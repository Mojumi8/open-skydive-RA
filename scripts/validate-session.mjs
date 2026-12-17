/** Bounded repeated-session stress check using a local model fixture and isolated state. */
import { _electron as electron } from 'playwright';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const iterations = Number(process.env.RA_SESSION_ITERATIONS || 100);
if (!Number.isInteger(iterations) || iterations < 1 || iterations > 500)
  throw new Error('Use 1..500 iterations.');
const dir = await mkdtemp(join(tmpdir(), 'ra-session-'));
const workspace = join(dir, 'workspace');
await mkdir(workspace);
const content =
  '# Repeated-session fixture\n' + 'Measured fixture input, not experimental data.\n'.repeat(500);
let calls = 0;
const server = createServer((req, res) => {
  let raw = '';
  req.on('data', (b) => (raw += b));
  req.on('end', () => {
    const payload = JSON.parse(raw),
      context = JSON.parse(payload.messages[1].content);
    const number = context.userRequest.match(/#(\d+)/)?.[1];
    const done = context.history.length > 0;
    calls++;
    const answer = done
      ? { message: `Note ${number} retained.`, action: null, done: true }
      : {
          message: `Save fixture note ${number}.`,
          action: {
            tool: 'write_file',
            args: { path: `notes/note-${number}.md`, content },
            reason: 'Repeated-session fixture.',
          },
          done: false,
        };
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(answer) } }] }));
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
let app;
try {
  app = await electron.launch({
    executablePath: process.env.RA_ELECTRON_EXECUTABLE || undefined,
    args: process.env.RA_ELECTRON_EXECUTABLE ? [] : ['.'],
    chromiumSandbox: true,
    env: { ...process.env, RA_USER_DATA: join(dir, 'state'), ELECTRON_RUN_AS_NODE: '' },
  });
  let page = await app.firstWindow();
  await page.waitForSelector('.hero');
  await page.addInitScript(() => {
    window.__fixtureSpoken = [];
    speechSynthesis.speak = (utterance) => window.__fixtureSpoken.push(utterance.text);
  });
  await page.evaluate(
    async ({ workspace, url }) => {
      const b = await window.ra.bootstrap();
      await window.ra.saveSettings({
        ...b.settings,
        workspace,
        approvalMode: 'workspace',
        providers: [
          {
            id: 'fixture',
            name: 'Local protocol fixture',
            kind: 'openai',
            baseUrl: url,
            model: 'fixture',
            vision: false,
          },
        ],
        activeProviderId: 'fixture',
        voice: { ...b.settings.voice, speak: true },
      });
    },
    { workspace, url: `http://127.0.0.1:${server.address().port}/v1` },
  );
  await page.reload();
  await page.waitForSelector('.hero');
  const metrics = [];
  let cappedSpeechChecks = 0;
  const start = Date.now();
  for (let i = 0; i < iterations; i++) {
    const state = await page.evaluate(
      (number) =>
        new Promise(async (resolve, reject) => {
          const timer = setTimeout(() => {
            unsubscribe();
            reject(new Error('Session task timed out'));
          }, 20000);
          const unsubscribe = window.ra.onEvent((e) => {
            if (e.type === 'run' && ['done', 'error', 'stopped'].includes(e.run.status)) {
              clearTimeout(timer);
              unsubscribe();
              resolve({
                status: e.run.status,
                eventCount: e.run.events.length,
                errors: e.run.events.filter((v) => v.type === 'error').map((v) => v.text),
              });
            }
          });
          try {
            await window.ra.run(`Save fixture note #${number}.`);
          } catch (e) {
            clearTimeout(timer);
            unsubscribe();
            reject(e);
          }
        }),
      i,
    );
    if (state.status !== 'done' || state.errors.length)
      throw new Error('Repeated session failure: ' + JSON.stringify(state));
    await page.waitForFunction(
      (expected) => window.__fixtureSpoken.at(-1) === expected,
      `Note ${i} retained.`,
      { timeout: 5000 },
    );
    if (state.eventCount === 600) cappedSpeechChecks++;
    if (i % 10 === 0 || i === iterations - 1) {
      const memory = await app.evaluate(({ app }) =>
        app.getAppMetrics().reduce((total, p) => total + (p.memory?.workingSetSize || 0), 0),
      );
      metrics.push({ iteration: i + 1, workingSetKiB: memory, eventCount: state.eventCount });
    }
    if ((i + 1) % 25 === 0) console.log('Verified', i + 1, 'sequential fixture tasks.');
  }
  const files = (await readdir(join(workspace, 'notes'))).filter((n) => n.endsWith('.md'));
  if (files.length !== iterations) throw new Error('An output was lost or overwritten');
  if ((await readFile(join(workspace, `notes/note-${iterations - 1}.md`), 'utf8')) !== content)
    throw new Error('Output content changed');
  await page.waitForFunction(
    () => {
      const e = document.querySelector('.conversation');
      return e && e.scrollHeight - e.scrollTop - e.clientHeight <= 5;
    },
    undefined,
    { timeout: 5000 },
  );
  const finalScroll = await page.locator('.conversation').evaluate((e) => ({
    scrollHeight: e.scrollHeight,
    scrollTop: e.scrollTop,
    clientHeight: e.clientHeight,
  }));
  await page.reload();
  await page.waitForSelector('.hero');
  const restored = await page.evaluate(() => window.ra.bootstrap());
  if (restored.run.status !== 'done' || restored.run.events.length > 600)
    throw new Error('Bounded session did not restore');
  const report = {
    date: new Date().toISOString(),
    platform: process.platform,
    iterations,
    model: 'isolated local protocol fixture',
    paidInference: false,
    calls,
    outputs: files.length,
    retainedEvents: restored.run.events.length,
    speechRepliesAtEventLimit: cappedSpeechChecks,
    speechOutput:
      'speechSynthesis.speak is replaced by a test recorder: this verifies UI reply dispatch, not physical audio.',
    finalScroll,
    durationMs: Date.now() - start,
    metrics,
  };
  await mkdir('.work/validation', { recursive: true });
  await writeFile(
    process.env.RA_SESSION_REPORT || '.work/validation/repeated-session.json',
    JSON.stringify(report, null, 2),
  );
  console.log(
    JSON.stringify({
      iterations,
      calls,
      outputs: files.length,
      retainedEvents: restored.run.events.length,
      durationMs: report.durationMs,
      metrics,
    }),
  );
} finally {
  if (app) {
    await app.evaluate(({ app }) => app.quit()).catch(() => {});
    await app.close().catch(() => {});
  }
  server.closeAllConnections();
  server.close();
  await rm(dir, { recursive: true, force: true });
}
