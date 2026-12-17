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
