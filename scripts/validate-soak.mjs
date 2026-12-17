/** Cadenced monitor -> read -> write -> verify soak, in isolated app/desktop state.
 * Uses a local protocol fixture, never an account. Example:
 * RA_SOAK_HOURS=12 RA_SOAK_INTERVAL_SECONDS=300 xvfb-run -a node scripts/validate-soak.mjs
 * A short smoke can use RA_SOAK_HOURS=0.02 RA_SOAK_INTERVAL_SECONDS=35.
 */
import { _electron as electron } from 'playwright';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';

const duration = Number(process.env.RA_SOAK_HOURS || 12) * 3600000;
const interval = Number(process.env.RA_SOAK_INTERVAL_SECONDS || 300) * 1000;
const reloadEvery = Number(process.env.RA_SOAK_RELOAD_EVERY || 12);
if (
  !Number.isFinite(duration) ||
  duration < 60000 ||
  duration > 24 * 3600000 ||
  !Number.isFinite(interval) ||
  interval < 35000 ||
  !Number.isInteger(reloadEvery) ||
  reloadEvery < 1
)
  throw new Error('Use a duration of1minute..24hours and an interval of at least35seconds.');
await mkdir('.work/validation', { recursive: true });
const dir = resolve(await mkdtemp('.work/soak-'));
const workspace = join(dir, 'workspace');
await mkdir(workspace);
const reportPath = process.env.RA_SOAK_REPORT || '.work/validation/soak.json';
let app,
  page,
  requests = 0;
const report = {
  startedAt: new Date().toISOString(),
  requestedDurationMs: duration,
  intervalMs: interval,
  reloadEvery,
  pid: process.pid,
  status: 'starting',
  platform: process.platform,
  workspace,
  model: 'isolated local protocol fixture',
  paidInference: false,
  scope:
    'File/log monitor, hidden sandboxed desktop, actual workspace tools and periodic renderer reload. No physical microphone, external model or hardware.',
  samples: [],
};
async function save() {
  await writeFile(reportPath, JSON.stringify({ ...report, requests }, null, 2));
}
const server = createServer((req, res) => {
  let raw = '';
  req.on('data', (b) => {
    raw += b;
    if (raw.length > 1000000) req.destroy();
  });
  req.on('end', () => {
    try {
      const body = JSON.parse(raw);
      const context = JSON.parse(body.messages[1].content);
      const last = context.history.at(-1);
      let answer;
      if (!last)
        answer = {
          message: 'Read the actual fixture log.',
          action: {
            tool: 'read_file',
            args: { path: 'experiment.log' },
            reason: 'Inspect the monitored file.',
          },
          done: false,
        };
      else if (last.action?.tool === 'read_file') {
        const text = last.result?.text;
        const tick = text?.match(/^tick=(\d+)$/m)?.[1];
        if (!tick) throw new Error('Actual monitored text was not available to the fixture.');
        answer = {
          message: 'Retain verified fixture tick ' + tick + '.',
          action: {
            tool: 'write_file',
            args: { path: `observations/tick-${tick}.txt`, content: text },
            reason: 'Retain exactly the observed log, not a measurement claim.',
          },
          done: false,
        };
      } else if (last.action?.tool === 'write_file')
        answer = { message: 'Fixture observation saved.', action: null, done: true };
      else throw new Error('Unexpected history state in soak fixture.');
      requests++;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(answer) } }] }));
    } catch (e) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: e.message }));
    }
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function listenToState() {
  await page.evaluate(async () => {
    const bootstrap = await window.ra.bootstrap();
    window.__soakState = { run: bootstrap.run, monitors: bootstrap.monitors };
    window.ra.onEvent((e) => {
      if (e.type === 'run') window.__soakState.run = e.run;
      if (e.type === 'monitors') window.__soakState.monitors = e.monitors;
    });
  });
}
try {
  app = await electron.launch({
    executablePath: process.env.RA_ELECTRON_EXECUTABLE || undefined,
    args: process.env.RA_ELECTRON_EXECUTABLE ? [] : ['.'],
    chromiumSandbox: true,
    env: { ...process.env, RA_USER_DATA: join(dir, 'state'), ELECTRON_RUN_AS_NODE: '' },
  });
  page = await app.firstWindow();
  await page.waitForSelector('.hero');
  await listenToState();
  await writeFile(
    join(workspace, 'experiment.log'),
    'tick=0\nFixture baseline; not experimental data.\n',
  );
  await page.evaluate(
    async ({ workspace, url }) => {
      const b = await window.ra.bootstrap();
      await window.ra.saveSettings({
        ...b.settings,
        workspace,
        approvalMode: 'workspace',
        providers: [
          {
            id: 'soak-fixture',
            name: 'Local soak fixture',
            kind: 'openai',
            baseUrl: url,
            model: 'fixture',
            vision: false,
          },
        ],
        activeProviderId: 'soak-fixture',
      });
      await window.ra.watch(
        'experiment.log',
        'Read the actual changed file and save an exact fixture observation. Do not run a program or control the desktop.',
        10,
      );
    },
    { workspace, url: `http://127.0.0.1:${server.address().port}/v1` },
  );
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hide());
  if (process.env.RA_ELECTRON_EXECUTABLE) {
    const bytes = await readFile(join(process.env.RA_ELECTRON_EXECUTABLE, '..', 'resources/app.asar'));
    report.appAsarSha256 = createHash('sha256').update(bytes).digest('hex');
  }
  report.status = 'running';
  await save();
  const start = Date.now();
  let tick = 0;
  while (Date.now() - start < duration) {
    if (existsSync('.work/STOP_SOAK')) {
      report.status = 'stopped-by-file';
      break;
    }
    tick++;
    const text = `tick=${tick}\nFixture timestamp=${new Date().toISOString()}\nNot experimental data.\n`;
    const writtenAt = Date.now();
    await writeFile(join(workspace, 'experiment.log'), text);
    const output = join(workspace, 'observations', `tick-${tick}.txt`);
    let state;
    while (Date.now() - writtenAt < 45000) {
      state = await page.evaluate(() => window.__soakState);
      if (state.run.status === 'error')
        throw new Error(
          'Agent failed: ' + state.run.events.filter((e) => e.type === 'error').at(-1)?.text,
        );
      if (existsSync(output) && state.run.status === 'done') break;
      if (!state.monitors[0]?.active) throw new Error('The log monitor stopped unexpectedly.');
      await sleep(500);
    }
    if (!existsSync(output) || state.run.status !== 'done')
      throw new Error('Monitor did not complete the next fixture observation within45seconds.');
    if ((await readFile(output, 'utf8')) !== text) throw new Error('Observed text was altered or lost.');
    const metrics = await app.evaluate(({ app }) =>
      app.getAppMetrics().reduce((n, p) => n + (p.memory?.workingSetSize || 0), 0),
    );
    report.samples.push({
      tick,
      elapsedMs: Date.now() - start,
      latencyMs: Date.now() - writtenAt,
      workingSetKiB: metrics,
      eventCount: state.run.events.length,
    });
    if (tick % reloadEvery === 0) {
      await page.reload();
      await page.waitForSelector('.hero');
      await listenToState();
      report.rendererReloads = (report.rendererReloads || 0) + 1;
    }
    await save();
    console.log(
      `Verified fixture observation ${tick}; elapsed ${Math.round((Date.now() - start) / 1000)}s.`,
    );
    const until = Math.min(start + duration, start + tick * interval);
    while (Date.now() < until) {
      if (existsSync('.work/STOP_SOAK')) break;
      await sleep(Math.min(10000, until - Date.now()));
    }
  }
  report.elapsedMs = Date.now() - start;
  if (report.status === 'running') report.status = 'passed';
} catch (e) {
  report.status = 'failed';
  report.error = e.stack || e.message;
  process.exitCode = 1;
} finally {
  if (app) {
    await page?.evaluate(() => window.ra.stop()).catch(() => {});
    await app.evaluate(({ app }) => app.quit()).catch(() => {});
    await app.close().catch(() => {});
  }
  server.closeAllConnections();
  server.close();
  report.finishedAt = new Date().toISOString();
  await save();
  console.log(
    JSON.stringify({ status: report.status, samples: report.samples.length, report: reportPath }),
  );
}
