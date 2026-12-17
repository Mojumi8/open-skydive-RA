import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { Store } from '../../electron/core/store';
const availability = vi.hoisted(() => ({ secure: false }));
vi.mock('electron', () => ({
  safeStorage: {
    isEncryptionAvailable: () => availability.secure,
    getSelectedStorageBackend: () => (availability.secure ? 'gnome_libsecret' : 'basic_text'),
    encryptString: (s: string) => Buffer.from('encrypted:' + s),
    decryptString: (s: Buffer) => s.toString().replace(/^encrypted:/, ''),
  },
}));
const dirs: string[] = [];
async function create() {
  const dir = await mkdtemp(join(tmpdir(), 'ra-store-'));
  dirs.push(dir);
  const store = new Store(dir);
  await store.load();
  return store;
}
afterEach(async () => {
  availability.secure = false;
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});
it('keeps credentials out of settings, exports and disk when no secure keyring is available', async () => {
  const store = await create();
  const input = store.publicSettings();
  input.providers[0].apiKey = 'fixture-secret-key';
  await store.saveSettings(input);
  expect(store.provider().apiKey).toBe('fixture-secret-key');
  expect(store.publicSettings().providers[0].apiKey).toBeUndefined();
  expect(store.publicSettings().providers[0].hasKey).toBe(true);
  expect(await readFile(join(store.dir, 'state.json'), 'utf8')).not.toContain('fixture-secret-key');
  await expect(readFile(join(store.dir, 'credentials.json'))).rejects.toThrow();
  const restarted = new Store(store.dir);
  await restarted.load();
  expect(restarted.provider().apiKey).toBeUndefined();
});
it('removes a deleted provider credential and resets session-only control on restart', async () => {
  availability.secure = true;
  const store = await create();
  const input = store.publicSettings();
  input.providers.push({ ...input.providers[0], id: 'temporary', apiKey: 'temporary-key' });
  input.approvalMode = 'session';
  await store.saveSettings(input);
  const next = store.publicSettings();
  next.providers = next.providers.filter((p) => p.id !== 'temporary');
  await store.saveSettings(next);
  expect(store.key('temporary')).toBeUndefined();
  expect(await readFile(join(store.dir, 'credentials.json'), 'utf8')).not.toContain('temporary');
  const restarted = new Store(store.dir);
  await restarted.load();
  expect(restarted.settings.approvalMode).toBe('workspace');
});
it('preserves a corrupt state before a later successful save', async () => {
  const store = await create();
  const corrupt = '{unreadable state';
  await writeFile(join(store.dir, 'state.json'), corrupt);
  const restarted = new Store(store.dir);
  await restarted.load();
  await restarted.persist();
  const recovery = (await readdir(store.dir)).find((n) => /^state-recovery-\d+\.json$/.test(n));
  expect(recovery).toBeDefined();
  expect(await readFile(join(store.dir, recovery!), 'utf8')).toBe(corrupt);
  expect(JSON.parse(await readFile(join(store.dir, 'state.json'), 'utf8')).settings).toBeDefined();
});
it('archives and restores the exact conversation without restoring pending actions or settings', async () => {
  const store = await create();
  store.run = {
    id: crypto.randomUUID(),
    status: 'review',
    events: [
      { id: crypto.randomUUID(), at: Date.now(), type: 'user', text: 'Investigate the RC filter.' },
    ],
    pending: {
      id: crypto.randomUUID(),
      action: { tool: 'write_file', args: { path: 'x', content: 'y' }, reason: 'fixture' },
    },
  };
  await store.archiveSession();
  const sessions = await store.sessions();
  expect(sessions).toHaveLength(1);
  expect(sessions[0].title).toBe('Investigate the RC filter.');
  const restored = await store.archivedSession(store.run.id);
  expect(restored.events).toEqual(store.run.events);
  expect(restored.status).toBe('stopped');
  expect(restored.pending).toBeUndefined();
  const restarted = new Store(store.dir);
  await restarted.load();
  expect(await restarted.sessions()).toEqual(sessions);
  store.settings.workspace = join(store.dir, 'another-project');
  await expect(store.archivedSession(restored.id)).rejects.toThrow('research folder');
  await expect(store.archivedSession('../state')).rejects.toThrow();
});
it('does not replace an unreadable archive index or delete its archive files', async () => {
  const store = await create();
  store.run.events = [
    { id: crypto.randomUUID(), at: Date.now(), type: 'user', text: 'Keep this note.' },
  ];
  await store.archiveSession();
  const archive = join(store.dir, 'sessions', `${store.run.id}.json`);
  const original = await readFile(archive, 'utf8');
  await writeFile(join(store.dir, 'sessions/index.json'), 'broken index');
  await expect(store.archiveSession()).rejects.toThrow('retained');
  expect(await readFile(archive, 'utf8')).toBe(original);
});
