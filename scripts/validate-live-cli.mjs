/** Optional account-backed smoke test; not part of npm test or CI. */
import { _electron as electron } from 'playwright';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
if (!process.env.RA_LIVE_CODEX)
  throw new Error(
    'Set RA_LIVE_CODEX to an installed, signed-in Codex executable. This optional test uses your account.',
  );
const root = await mkdtemp(join(tmpdir(), 'ra-live-cli-'));
const workspace = join(root, 'workspace');
await mkdir(workspace);
await copyFile('examples/circuits/rc-lowpass.cir', join(workspace, 'rc-lowpass.cir'));
let application;
try {
  application = await electron.launch({
    executablePath: process.env.RA_ELECTRON_EXECUTABLE || undefined,
    args: process.env.RA_ELECTRON_EXECUTABLE ? [] : ['.'],
    chromiumSandbox: true,
    env: { ...process.env, RA_USER_DATA: join(root, 'state'), ELECTRON_RUN_AS_NODE: '' },
  });
  const page = await application.firstWindow();
  await page.waitForSelector('.hero');
  await page.evaluate(
    async ({ workspace, cli }) => {
      const b = await window.ra.bootstrap();
      await window.ra.saveSettings({
        ...b.settings,
        workspace,
        providers: [
          {
            id: 'live-codex',
            name: 'Installed Codex CLI',
            kind: 'codex-cli',
            baseUrl: '',
            model: '',
            cliPath: cli,
            vision: false,
          },
        ],
        activeProviderId: 'live-codex',
        maxSteps: 6,
      });
      await window.ra.run(
        'Read rc-lowpass.cir from the workspace using read_file. From the actual component values, calculate the ideal RC cutoff frequency in Hz and explain which values you used. Do not write files, execute recipes or use external tools. Finish with the numerical result and distinguish it from a measured result.',
      );
    },
    { workspace, cli: process.env.RA_LIVE_CODEX },
  );
  const start = Date.now();
  let run;
  do {
    await new Promise((r) => setTimeout(r, 500));
    run = await page.evaluate(async () => (await window.ra.bootstrap()).run);
    if (run.pending) throw new Error('Unexpected mutation proposed: ' + run.pending.action.tool);
    if (Date.now() - start > 180000) throw new Error('Live CLI workflow timed out');
  } while (['running', 'review'].includes(run.status));
  if (run.status !== 'done')
    throw new Error('Live CLI failed: ' + JSON.stringify(run.events.filter((e) => e.type === 'error')));
  if (!run.events.some((e) => e.type === 'tool' && e.action?.tool === 'read_file'))
    throw new Error('The model did not inspect the actual netlist');
  const answers = run.events
    .filter((e) => e.type === 'assistant')
    .map((e) => e.text)
    .join('\n');
  const report = {
    date: new Date().toISOString(),
    platform: process.platform,
    sandboxDisabled: await application.evaluate(({ app }) => app.commandLine.hasSwitch('no-sandbox')),
    status: run.status,
    durationMs: Date.now() - start,
    events: run.events,
  };
  await mkdir('docs/validation', { recursive: true });
  await writeFile(
    'docs/validation/live-codex-rc.json',
    JSON.stringify(report, null, 2).replaceAll(workspace, '<isolated-test-workspace>'),
  );
  const normalized = answers.replace(/(?<=\d),(?=\d{3}(?:\D|$))/g, '');
  if (!/1591|1[.,]59\s*k|1[.,]59\s*×?\s*10\^?3/i.test(normalized))
    throw new Error('The cutoff result needs review: ' + answers);
  console.log('Live Codex -> actual netlist -> ideal cutoff: passed in', report.durationMs, 'ms.');
  console.log(answers);
} finally {
  if (application) {
    await application.evaluate(({ app }) => app.quit()).catch(() => {});
    await application.close().catch(() => {});
  }
  await rm(root, { recursive: true, force: true });
}
