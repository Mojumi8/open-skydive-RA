import type { Monitor } from '../../shared/types';
export type Sample = { text: string; signature: string | number[] };
export function changed(before: Sample, after: Sample) {
  if (typeof before.signature === 'string' || typeof after.signature === 'string')
    return before.signature !== after.signature;
  const a = before.signature,
    b = after.signature;
  if (a.length !== b.length) return true;
  let sum = 0,
    count = 0;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    sum += d;
    if (d > 15) count++;
  }
  return count / a.length >= 0.08 && sum / a.length >= 3.5;
}
export class MonitorManager {
  private items = new Map<
    string,
    { data: Monitor; timer?: NodeJS.Timeout; baseline?: Sample; busy: boolean; lastDispatch: number }
  >();
  constructor(
    private read: (path: string) => Promise<Sample | null>,
    private isBusy: () => boolean,
    private onChange: (data: Monitor, sample: Sample) => Promise<void>,
    private emit: (data: Monitor[]) => void,
  ) {}
  list() {
    return [...this.items.values()].map((m) => ({ ...m.data }));
  }
  async add(path: string, instruction: string, interval: number) {
    if (this.items.size >= 8) throw new Error('At most 8 monitors can run at once.');
    const baseline = (await this.read(path)) || undefined;
    const data: Monitor = { id: crypto.randomUUID(), path, instruction, interval, active: true };
    const item = {
      data,
      baseline,
      busy: false,
      lastDispatch: 0,
      timer: undefined as NodeJS.Timeout | undefined,
    };
    this.items.set(data.id, item);
    item.timer = setInterval(() => void this.tick(data.id), interval * 1000);
    this.emit(this.list());
    return this.list();
  }
  async tick(id: string) {
    const item = this.items.get(id);
    if (!item || item.busy || !item.data.active) return;
    item.busy = true;
    try {
      const sample = await this.read(item.data.path);
      if (!sample) return;
      if (item.baseline && changed(item.baseline, sample)) {
        item.data.lastChanged = Date.now();
        item.data.lastText = sample.text.slice(-500);
        this.emit(this.list());
        if (
          !this.isBusy() &&
          Date.now() - item.lastDispatch >= Math.max(30, item.data.interval) * 1000
        ) {
          const previous = item.baseline;
          item.baseline = sample;
          item.lastDispatch = Date.now();
          await this.onChange(item.data, {
            ...sample,
            text: changeEvidence(previous?.text || '', sample.text),
          });
        }
      } else if (!item.baseline) item.baseline = sample;
    } catch (e) {
      item.data.active = false;
      item.data.lastText = (e as Error).message;
      clearInterval(item.timer);
      this.emit(this.list());
    } finally {
      item.busy = false;
    }
  }
  remove(id: string) {
    const item = this.items.get(id);
    if (item) clearInterval(item.timer);
    this.items.delete(id);
    this.emit(this.list());
    return this.list();
  }
  clear() {
    for (const item of this.items.values()) clearInterval(item.timer);
    this.items.clear();
    this.emit([]);
  }
}

function changeEvidence(before: string, after: string) {
  if (after.length <= 18000) return after;
  let at = 0;
  while (at < before.length && at < after.length && before[at] === after[at]) at++;
  const start = Math.max(0, after.lastIndexOf('\n', Math.max(0, at - 500)));
  const line = after.slice(0, start).split('\n').length;
  return `Changed region near line ${line}. Excerpts are bounded; read the source file for omitted details.\nPrevious:\n${before.slice(Math.max(0, at - 500), at + 6500)}\nUpdated:\n${after.slice(start, start + 10000)}`;
}
