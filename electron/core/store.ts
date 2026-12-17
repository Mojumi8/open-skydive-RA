import { safeStorage } from 'electron';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { defaultSettings } from '../../shared/defaults';
import type { Paper, RunState, Settings } from '../../shared/types';
import { settingsSchema } from '../../shared/types';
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
        await writeFile(
          join(this.dir, 'state-recovery.txt'),
          'The state file could not be loaded. The original state.json has not been deleted. ' +
            String(e),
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
  key(id: string) {
    return this.secrets[id];
  }
}
