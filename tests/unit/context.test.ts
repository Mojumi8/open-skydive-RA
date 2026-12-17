import { expect, it } from 'vitest';
import { boundedHistory } from '../../electron/core/context';
it('bounds very large evidence and labels omissions', () => {
  const history = Array.from({ length: 20 }, (_, i) => ({
    action: { tool: 'read_file' },
    result: 'x'.repeat(200000),
    index: i,
  }));
  const result = boundedHistory(history);
  expect(JSON.stringify(result).length).toBeLessThan(48500);
  expect(JSON.stringify(result)).toContain('truncated');
  expect(JSON.stringify(result)).toContain('Inspect a narrower');
});
it('retains the actual output path after a large write payload', () => {
  const result = boundedHistory([
    {
      action: {
        tool: 'write_file',
        args: { path: 'notes/result.md', content: 'x'.repeat(30000) },
        reason: 'Save note',
      },
      result: { path: 'notes/result-123.md' },
    },
  ]) as any[];
  expect(result[0].action.tool).toBe('write_file');
  expect(result[0].result.path).toBe('notes/result-123.md');
  expect(JSON.stringify(result)).not.toContain('x'.repeat(1000));
});
it('counts JSON escaping when bounding quoted evidence', () => {
  const result = boundedHistory(
    Array.from({ length: 10 }, () => ({ action: { tool: 'read_file' }, result: '"\\\n'.repeat(50000) })),
  );
  expect(JSON.stringify(result).length).toBeLessThan(48500);
  expect(JSON.stringify(result)).toContain('read_file');
});
it('caps retained session events by both size and count', async () => {
  const { boundedEvents } = await import('../../electron/core/context');
  const events = Array.from({ length: 1000 }, (_, i) => ({ index: i, text: 'x'.repeat(1000) }));
  const kept = boundedEvents(events, 10000, 600);
  expect(JSON.stringify(kept).length).toBeLessThan(11000);
  expect(kept.at(-1)?.index).toBe(999);
  expect(boundedEvents(events, 2_000_000, 600)).toHaveLength(600);
});
