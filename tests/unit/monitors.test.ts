import { expect, it, vi } from 'vitest';
import { MonitorManager, changed } from '../../electron/services/monitors';
it('ignores small screenshot noise and detects meaningful changes', () => {
  const base = { text: '', signature: Array(100).fill(100) };
  expect(changed(base, { text: '', signature: Array(100).fill(101) })).toBe(false);
  expect(changed(base, { text: '', signature: [200, ...Array(99).fill(100)] })).toBe(false);
  expect(changed(base, { text: '', signature: [...Array(15).fill(200), ...Array(85).fill(100)] })).toBe(
    true,
  );
});
it('keeps an in-flight file change pending until the agent is idle', async () => {
  let value = 'old',
    busy = true;
  const onChange = vi.fn().mockResolvedValue(undefined);
  const manager = new MonitorManager(
    async () => ({ text: value, signature: value }),
    () => busy,
    onChange,
    () => {},
  );
  const [m] = await manager.add('train.log', 'Summarize', 10);
  value = 'new';
  await manager.tick(m.id);
  expect(onChange).not.toHaveBeenCalled();
  busy = false;
  await manager.tick(m.id);
  expect(onChange).toHaveBeenCalledTimes(1);
  await manager.tick(m.id);
  expect(onChange).toHaveBeenCalledTimes(1);
  manager.clear();
  expect(manager.list()).toEqual([]);
});
it('stops a failed monitor and reports its error', async () => {
  let fail = false;
  const manager = new MonitorManager(
    async () => {
      if (fail) throw new Error('Log missing');
      return { text: 'a', signature: 'a' };
    },
    () => false,
    async () => {},
    () => {},
  );
  const [m] = await manager.add('train.log', 'Summarize', 10);
  fail = true;
  await manager.tick(m.id);
  expect(manager.list()[0].active).toBe(false);
  expect(manager.list()[0].lastText).toBe('Log missing');
  manager.clear();
});
it('passes a bounded changed region from a large file rather than an unchanged tail', async () => {
  let value = 'A'.repeat(40000) + '\nunchanged tail';
  const onChange = vi.fn().mockResolvedValue(undefined);
  const manager = new MonitorManager(
    async () => ({ text: value, signature: value }),
    () => false,
    onChange,
    () => {},
  );
  const [m] = await manager.add('config.log', 'Inspect changes', 10);
  value = 'NEW PARAMETER\n' + value;
  await manager.tick(m.id);
  const sample = onChange.mock.calls[0][1];
  expect(sample.text).toContain('NEW PARAMETER');
  expect(sample.text.length).toBeLessThan(18000);
  manager.clear();
});
