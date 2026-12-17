import { safeStorage } from 'electron';
import { copyFile, mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import { defaultSettings } from '../../shared/defaults';
import type { Paper, RunState, SessionSummary, Settings } from '../../shared/types';
import { actionSchema, settingsSchema } from '../../shared/types';
import { boundedEvents } from './context';
const summarySchema = z.object({
  id: z.string().uuid(),
  title: z.string().max(160),
  workspace: z.string().max(4000),
  updatedAt: z.number().finite(),
  eventCount: z.number().int().nonnegative(),
});
const archivedRunSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['idle', 'running', 'review', 'stopped', 'done', 'error']),
  startedAt: z.number().finite().optional(),
  finishedAt: z.number().finite().optional(),
  events: z
    .array(
      z.object({
        id: z.string().uuid(),
        at: z.number().finite(),
        type: z.enum([
          'user',
          'assistant',
          'tool',
          'error',
          'approval',
          'status',
          'artifact',
          'monitor',
        ]),
        text: z.string().max(30000),
        action: actionSchema.optional(),
        data: z.unknown().optional(),
      }),
    )
    .max(600),
});
export class Store {
  settings: Settings = structuredClone(defaultSettings);
  papers: Paper[] = [];
  run: RunState = { id: crypto.randomUUID(), status: 'idle', events: [] };
  private secrets: Record<string, string> = {};
  private queue: Promise<void> = Promise.resolve();
  constructor(public dir: string) {}
  async load() {
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    try {
      const data = JSON.parse(await readFile(join(this.dir, 'state.json'), 'utf8'));
      this.settings = settingsSchema.parse(data.settings);
      if (this.settings.approvalMode === 'session') this.settings.approvalMode = 'workspace';
      this.papers = Array.isArray(data.papers) ? data.papers : [];
      if (data.run)
        this.run = {
          ...data.run,
          status: ['running', 'review'].includes(data.run.status) ? 'stopped' : data.run.status,
          pending: undefined,
        };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') {
        const backup = `state-recovery-${Date.now()}.json`;
        await copyFile(join(this.dir, 'state.json'), join(this.dir, backup)).catch(() => {});
        await writeFile(
          join(this.dir, 'state-recovery.txt'),
          `The state file could not be loaded. A recovery copy was requested at ${backup}. ` + String(e),
        );
      }
    }
    try {
      const data = JSON.parse(await readFile(join(this.dir, 'credentials.json'), 'utf8'));
      if (this.encryptionAvailable())
        for (const [k, v] of Object.entries(data))
          this.secrets[k] = safeStorage.decryptString(Buffer.from(v as string, 'base64'));
    } catch {
      /* Do not expose a credential decryption failure or its contents. */
    }
  }
  encryptionAvailable() {
    return (
      safeStorage.isEncryptionAvailable() &&
      !(process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text')
    );
  }
  publicSettings(): Settings {
    return {
      ...this.settings,
      providers: this.settings.providers.map((p) => ({
        ...p,
        apiKey: undefined,
        hasKey: !!this.secrets[p.id],
      })),
      voice: { ...this.settings.voice, apiKey: undefined, hasKey: !!this.secrets.voice },
    };
  }
  provider() {
    const p = this.settings.providers.find((p) => p.id === this.settings.activeProviderId);
    if (!p) throw new Error('Select a model provider in Settings.');
    return { ...p, apiKey: this.secrets[p.id] };
  }
  voiceKey() {
    return this.secrets.voice || '';
  }
  async saveSettings(input: Settings) {
    const parsed = settingsSchema.parse(input);
    const retained = new Set(['voice', ...parsed.providers.map((p) => p.id)]);
    for (const id of Object.keys(this.secrets)) if (!retained.has(id)) delete this.secrets[id];
    for (const p of parsed.providers) {
      if (p.apiKey !== undefined) this.secrets[p.id] = p.apiKey;
      delete p.apiKey;
      delete p.hasKey;
    }
    if (parsed.voice.apiKey !== undefined) this.secrets.voice = parsed.voice.apiKey;
    delete parsed.voice.apiKey;
    delete parsed.voice.hasKey;
    this.settings = parsed;
    await this.persist();
    if (this.encryptionAvailable()) {
      const encrypted = Object.fromEntries(
        Object.entries(this.secrets).map(([k, v]) => [
          k,
          safeStorage.encryptString(v).toString('base64'),
        ]),
      );
      await this.atomic('credentials.json', encrypted);
    }
    return this.publicSettings();
  }
  async atomic(name: string, data: unknown) {
    const task = async () => {
      const temp = join(this.dir, `${name}.tmp`);
      await writeFile(temp, JSON.stringify(data, null, 2), { mode: 0o600 });
      await rename(temp, join(this.dir, name));
    };
    this.queue = this.queue.catch(() => {}).then(task);
    await this.queue;
  }
  async persist() {
    await this.atomic('state.json', {
      settings: this.settings,
      papers: this.papers,
      run: { ...this.run, events: this.run.events.slice(-600) },
    });
  }
  async sessions(): Promise<SessionSummary[]> {
    await this.queue;
    try {
      const entries = z
        .array(summarySchema)
        .max(10000)
        .parse(JSON.parse(await readFile(join(this.dir, 'sessions/index.json'), 'utf8')));
      return entries.sort((a, b) => b.updatedAt - a.updatedAt);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw new Error('Session history index could not be read. Existing archives have been retained.');
    }
  }
  async archiveSession() {
    if (!this.run.events.length) return;
    const id = z.string().uuid().parse(this.run.id);
    const entries = await this.sessions();
    const summary: SessionSummary = {
      id,
      workspace: this.settings.workspace,
      updatedAt: Date.now(),
      title: (this.run.events.find((e) => e.type === 'user')?.text || 'Research session').slice(0, 160),
      eventCount: this.run.events.length,
    };
    await mkdir(join(this.dir, 'sessions'), { recursive: true, mode: 0o700 });
    const run = { ...this.run, pending: undefined, events: boundedEvents(this.run.events) };
    await this.atomic(`sessions/${id}.json`, { summary, run });
    await this.atomic('sessions/index.json', [summary, ...entries.filter((e) => e.id !== id)]);
  }
  async archivedSession(value: string): Promise<RunState> {
    const id = z.string().uuid().parse(value);
    await this.queue;
    const path = join(this.dir, 'sessions', `${id}.json`);
    if ((await stat(path)).size > 32 * 1024 * 1024)
      throw new Error('Session archive exceeds the size limit.');
    const data = JSON.parse(await readFile(path, 'utf8'));
    const summary = summarySchema.parse(data.summary);
    if (summary.id !== id) throw new Error('Session archive identity does not match.');
    if (resolve(summary.workspace) !== resolve(this.settings.workspace))
      throw new Error('Open this session’s research folder before restoring it.');
    const run = archivedRunSchema.parse(data.run);
    if (run.id !== id) throw new Error('Session identity does not match.');
    return {
      ...run,
      status: ['running', 'review'].includes(run.status) ? 'stopped' : run.status,
      pending: undefined,
    };
  }
  key(id: string) {
    return this.secrets[id];
  }
}
