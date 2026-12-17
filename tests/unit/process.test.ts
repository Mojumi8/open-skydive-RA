import { expect, it } from 'vitest';
import { runProcess } from '../../electron/core/process';
it('passes untrusted text as data rather than shell code', async () => {
  const text = 'hello; $(echo SECRET) `echo BAD`\n中文';
  const r = await runProcess(process.execPath, ['-e', 'process.stdin.pipe(process.stdout)'], {
    input: text,
  });
  expect(r.code).toBe(0);
  expect(r.stdout).toBe(text);
});
it('aborts a subprocess promptly', async () => {
  const controller = new AbortController();
  const start = Date.now();
  const result = runProcess(process.execPath, ['-e', 'setInterval(()=>{},1000)'], {
    signal: controller.signal,
  });
  setTimeout(() => controller.abort(), 80);
  await expect(result).rejects.toThrow('Cancelled');
  expect(Date.now() - start).toBeLessThan(1500);
});
it('enforces a timeout and reports nonzero exit codes', async () => {
  await expect(
    runProcess(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { timeout: 100 }),
  ).rejects.toThrow('timed out');
  const r = await runProcess(process.execPath, [
    '-e',
    'process.stderr.write("failure");process.exit(3)',
  ]);
  expect(r.code).toBe(3);
  expect(r.stderr).toBe('failure');
});
