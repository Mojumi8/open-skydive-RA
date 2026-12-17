import { expect, it, vi } from 'vitest';
import { Agent } from '../../electron/core/agent';
import { complete } from '../../electron/core/providers';
import { defaultSettings } from '../../shared/defaults';
vi.mock('../../electron/core/providers', async () => {
  const actual = await vi.importActual<typeof import('../../electron/core/providers')>(
    '../../electron/core/providers',
  );
  return { ...actual, complete: vi.fn() };
});
function setup() {
  const store = {
    settings: structuredClone(defaultSettings),
    run: { id: 'test', status: 'idle', events: [] },
    persist: vi.fn().mockResolvedValue(undefined),
    provider: () => ({
      id: 'test',
      name: 'Test',
      kind: 'openai',
      model: 'test',
      baseUrl: 'http://localhost',
      vision: false,
    }),
  };
  const execute = vi.fn().mockResolvedValue({ ok: true });
  const events: any[] = [];
  const agent = new Agent(
    store as any,
    (e) => events.push(e),
    execute,
    async () => undefined,
  );
  return { store, execute, events, agent };
}
const write = JSON.stringify({
  message: 'Save note.',
  action: { tool: 'write_file', args: { path: 'a.md', content: 'note' }, reason: 'Save findings.' },
  done: false,
});
const done = JSON.stringify({ message: 'Done.', action: null, done: true });
it('requires an exact pending local approval before mutation', async () => {
  vi.mocked(complete).mockResolvedValueOnce(write).mockResolvedValueOnce(done);
  const { agent, store, execute } = setup();
  const run = agent.start('Save a note.');
  await vi.waitFor(() => expect(store.run.status).toBe('review'));
  expect(execute).not.toHaveBeenCalled();
  expect(() => agent.approve('forged', true)).toThrow();
  agent.approve((store.run as any).pending.id, true);
  await run;
  expect(execute).toHaveBeenCalledTimes(1);
  expect(store.run.status).toBe('done');
});
it('stop releases pending approvals and prevents execution', async () => {
  vi.mocked(complete).mockResolvedValueOnce(write);
  const { agent, store, execute } = setup();
  const run = agent.start('Save a note.');
  await vi.waitFor(() => expect(store.run.status).toBe('review'));
  await agent.stop();
  await run;
  expect(execute).not.toHaveBeenCalled();
  expect(store.run.status).toBe('stopped');
});
it('blocks new tasks while archiving a session before resetting its conversation', async () => {
  const { store, agent, execute } = setup();
  let release!: () => void;
  const archive = vi.fn(
    () =>
      new Promise<void>((r) => {
        release = r;
      }),
  );
  Object.assign(store, { archiveSession: archive });
  const previousId = store.run.id;
  const reset = agent.reset();
  expect(agent.isBusy()).toBe(true);
  await expect(agent.start('Race this reset.')).rejects.toThrow('session change');
  release();
  await reset;
  expect(store.run.id).not.toBe(previousId);
  expect(store.run.events).toHaveLength(0);
  expect(agent.isBusy()).toBe(false);
  expect(execute).not.toHaveBeenCalled();
});
it('retains the action intent when cancellation happens during an automated tool call', async () => {
  vi.mocked(complete).mockResolvedValueOnce(write);
  const { agent, store, execute } = setup();
  store.settings.approvalMode = 'workspace';
  execute.mockImplementationOnce(async () => {
    expect(
      store.run.events.some((e: any) => e.type === 'status' && e.action?.tool === 'write_file'),
    ).toBe(true);
    await agent.stop();
    return { note: 'A tool may already have made a partial change when cancelled.' };
  });
  await agent.start('Record an interruptible operation.');
  expect(store.run.status).toBe('stopped');
  expect(store.run.events.some((e: any) => e.action?.tool === 'write_file')).toBe(true);
  expect(store.run.events.some((e: any) => e.type === 'tool')).toBe(false);
});
it('rejects a contradictory done + action proposal', async () => {
  vi.mocked(complete).mockResolvedValueOnce(write.replace('"done":false', '"done":true'));
  const { agent, store, execute } = setup();
  await agent.start('Save a note.');
  expect(execute).not.toHaveBeenCalled();
  expect(store.run.status).toBe('error');
});
it('allows a model to recover from one failed tool instead of claiming three failures', async () => {
  vi.mocked(complete)
    .mockResolvedValueOnce(
      JSON.stringify({
        message: 'Read the data.',
        action: { tool: 'read_file', args: { path: 'missing.txt' }, reason: 'Inspect' },
        done: false,
      }),
    )
    .mockResolvedValueOnce(done);
  const { agent, store, execute } = setup();
  execute.mockRejectedValueOnce(new Error('File missing'));
  await agent.start('Inspect a file.');
  expect(complete).toHaveBeenCalled();
  expect(store.run.status).toBe('done');
});
it('supports explicitly selected workspace automation while retaining command review', async () => {
  vi.mocked(complete).mockResolvedValueOnce(write).mockResolvedValueOnce(done);
  const { agent, store, execute } = setup();
  store.settings.approvalMode = 'workspace';
  await agent.start('Save the research note.');
  expect(execute).toHaveBeenCalledTimes(1);
  expect(store.run.status).toBe('done');
});
it('does not let a text-only model guess native desktop coordinates', async () => {
  vi.mocked(complete).mockResolvedValueOnce(
    JSON.stringify({
      message: 'Click the field.',
      action: {
        tool: 'desktop_click',
        args: { x: 200, y: 100 },
        reason: 'Test unobserved coordinates.',
      },
      done: false,
    }),
  );
  const { agent, store, execute } = setup();
  await agent.start('Inspect the desktop.');
  expect(execute).not.toHaveBeenCalled();
  expect(store.run.status).toBe('error');
  expect(store.run.events.some((e: any) => e.text.includes('Vision input'))).toBe(true);
});
it('bounds saved tool evidence without changing the action being executed', async () => {
  const { agent, store } = setup();
  const action = {
    tool: 'write_file' as const,
    args: { path: 'large.md', content: 'x'.repeat(100000) },
    reason: 'Save full output',
  };
  await agent.event('tool', 'y'.repeat(100000), action, { path: 'large.md', text: 'z'.repeat(200000) });
  expect(action.args.content.length).toBe(100000);
  const event = store.run.events[0] as any;
  expect(event.action.args.content).toBeUndefined();
  expect(event.action.args.contentSha256).toMatch(/^[a-f0-9]{64}$/);
  expect(event.data.truncated).toBe(true);
  expect(JSON.stringify(event).length).toBeLessThan(65000);
});
