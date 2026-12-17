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
