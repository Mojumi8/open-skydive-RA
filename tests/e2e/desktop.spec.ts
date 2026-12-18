import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
let application: ElectronApplication, dir: string, server: Server, api: string;
let responses: unknown[] = [];
const requests: any[] = [];
let speechRequests = 0;
test.beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ra-e2e-'));
  await mkdir(join(dir, 'workspace'));
  await writeFile(
    join(dir, 'workspace', 'measurements.csv'),
    'frequency_hz,gain_db\n10,-1\n100,-2\n1000,-8\n',
  );
  server = createServer((req, res) => {
    let text = '';
    req.on('data', (b) => (text += b));
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');
      if (req.url?.endsWith('/chat/completions')) {
        requests.push(JSON.parse(text));
        const next = responses.shift() || { message: 'Ready for research.', action: null, done: true };
        res.end(
          JSON.stringify({
            choices: [{ message: { content: typeof next === 'string' ? next : JSON.stringify(next) } }],
          }),
        );
      } else if (req.url?.endsWith('/audio/transcriptions')) {
        speechRequests++;
        const timer = setTimeout(
          () => res.end(JSON.stringify({ text: 'This late transcript must be cancelled.' })),
          5000,
        );
        res.on('close', () => clearTimeout(timer));
      } else if (req.url === '/fixture') {
        res.setHeader('Content-Type', 'text/html');
        res.end(
          '<html><head><title>Engineering fixture</title></head><body>' +
            '<button hidden>Hidden prefix</button>'.repeat(150) +
            '<h1>Experiment control</h1><label>Gain <input id="gain" /></label><button id="apply" onclick="document.querySelector(\'h1\').textContent=\'Gain applied\'">Apply</button></body></html>',
        );
      } else res.end('{}');
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  api = `http://127.0.0.1:${(server.address() as any).port}`;
  application = await electron.launch({
    chromiumSandbox: process.env.RA_REQUIRE_SANDBOX === '1',
    executablePath: process.env.RA_ELECTRON_EXECUTABLE || undefined,
    args: [
      ...(process.env.RA_ELECTRON_EXECUTABLE ? [] : ['.']),
      ...(process.env.RA_REQUIRE_SANDBOX === '1' ? [] : ['--no-sandbox']),
      ...(process.env.RA_DPI_SCALE ? ['--force-device-scale-factor=' + process.env.RA_DPI_SCALE] : []),
    ],
    env: { ...process.env, RA_USER_DATA: join(dir, 'state'), ELECTRON_RUN_AS_NODE: '' },
  });
  // Playwright replaces the worker after a failure. Every fresh app needs its
  // own local fixture settings so later checks do not depend on earlier tests.
  const page = await application.firstWindow();
  await page.waitForSelector('.hero');
  await page.evaluate(async ({ workspace, api }) => {
    const b = await window.ra.bootstrap();
    await window.ra.saveSettings({
      ...b.settings,
      workspace,
      providers: [{ id: 'initial-fixture', name: 'Local test fixture', kind: 'openai', baseUrl: api + '/v1', model: 'test', vision: false }],
      activeProviderId: 'initial-fixture',
    });
  }, { workspace: join(dir, 'workspace'), api });
});
test.afterAll(async () => {
  if (application) {
    await application.evaluate(({ app }) => app.exit(0)).catch(() => {});
    await application.close().catch(() => {});
  }
  server?.close();
  await rm(dir, { recursive: true, force: true });
});
test('launches a production desktop with navigation, settings and original assets', async () => {
  const page = await application.firstWindow();
  await expect(page.getByRole('heading', { name: 'Your research, in motion.' })).toBeVisible();
  await expect(page.locator('.sidebar .brand strong')).toHaveText('open-skydive-RA');
  await expect(page.locator('.hero-art img')).toBeVisible();
  expect(
    await page.locator('.hero-art img').evaluate((e: HTMLImageElement) => e.naturalWidth),
  ).toBeGreaterThan(100);
  expect(await page.evaluate(() => (window as any).require)).toBeUndefined();
  if (process.env.RA_REQUIRE_SANDBOX === '1') {
    expect(await application.evaluate(({ app }) => app.commandLine.hasSwitch('no-sandbox'))).toBe(false);
  }
  await expect(async () => {
    await page.screenshot({ path: 'test-results/workspace.png' });
  }).toPass({ timeout: 10000, intervals: [250, 500, 1000] });
  for (const label of ['Literature', 'Research lab', 'Artifacts', 'Monitors', 'Settings', 'Workspace']) {
    await page.locator('nav button,.settings-nav').filter({ hasText: label }).first().click();
  }
  await expect(page.getByRole('heading', { name: 'Your research, in motion.' })).toBeVisible();
});
test('persists the selected interface language and translates the research workflows', async () => {
  const page = await application.firstWindow();
  await page.locator('.settings-nav').click();
  await page.getByRole('button', { name: 'Workspace & control', exact: true }).click();
  await page.getByLabel('Interface language', { exact: true }).selectOption('zh-CN');
  await page.getByRole('button', { name: '保存设置', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: '工作空间', exact: true }).click();
  await expect(page.getByRole('heading', { name: '让研究，持续向前。' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '分析电路设计' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await page.locator('.settings-nav').click();
  await page.getByRole('button', { name: '工作区与控制', exact: true }).click();
  await page.getByLabel('界面语言', { exact: true }).selectOption('en');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
});
test('runs an actual model/tool/review/artifact loop through IPC', async () => {
  const page = await application.firstWindow();
  await page.evaluate(
    async ({ api, root }) => {
      const b = await window.ra.bootstrap();
      await window.ra.saveSettings({
        ...b.settings,
        workspace: root,
        providers: [
          {
            id: 'mock',
            name: 'Test model',
            kind: 'openai',
            baseUrl: api + '/v1',
            model: 'test',
            vision: false,
          },
        ],
        activeProviderId: 'mock',
      });
    },
    { api, root: join(dir, 'workspace') },
  );
  responses = [
    {
      message: 'I will inspect your measurement data.',
      action: { tool: 'read_file', args: { path: 'measurements.csv' }, reason: 'Use actual data.' },
      done: false,
    },
    {
      message: 'I can save a research note from these measurements.',
      action: {
        tool: 'write_file',
        args: {
          path: 'notes/result.md',
          content: '# Measurement note\n\nThree actual data rows were inspected.\n',
        },
        reason: 'Save the observed result.',
      },
      done: false,
    },
    { message: 'The note was saved with the actual measurement count.', action: null, done: true },
  ];
  await page
    .getByRole('textbox', { name: 'Research instruction' })
    .fill('Inspect my measurements and save a note.');
  await page.getByRole('button', { name: 'Send instruction', exact: true }).click();
  await expect(page.getByText('Review proposed action')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve & execute' })).toBeVisible();
  expect(await readFile(join(dir, 'workspace', 'measurements.csv'), 'utf8')).toContain('frequency_hz');
  await page.getByRole('button', { name: 'Approve & execute' }).click();
  await expect(page.getByText('The note was saved with the actual measurement count.')).toBeVisible();
  expect(await readFile(join(dir, 'workspace', 'notes/result.md'), 'utf8')).toContain('Three actual');
  await page.screenshot({ path: 'test-results/research-loop.png' });
});
test('decline and emergency stop never execute pending writes', async () => {
  const page = await application.firstWindow();
  await page.evaluate(() => window.ra.newSession());
  responses = [
    {
      message: 'Proposed write.',
      action: {
        tool: 'write_file',
        args: { path: 'declined.txt', content: 'no' },
        reason: 'Test decline.',
      },
      done: false,
    },
  ];
  await page.evaluate(() => window.ra.run('Propose a write.'));
  await expect(page.getByRole('button', { name: 'Decline', exact: true })).toBeVisible();
  await expect(page.evaluate(() => window.ra.chooseWorkspace())).rejects.toThrow(
    'Stop the current task',
  );
  await page.getByRole('button', { name: 'Decline', exact: true }).click();
  await expect
    .poll(() => page.evaluate(async () => (await window.ra.bootstrap()).run.status))
    .toBe('stopped');
  await expect(readFile(join(dir, 'workspace', 'declined.txt'))).rejects.toThrow();
  responses = [
    {
      message: 'Proposed stop.',
      action: { tool: 'write_file', args: { path: 'stopped.txt', content: 'no' }, reason: 'Test stop.' },
      done: false,
    },
  ];
  await page.evaluate(() => window.ra.run('Propose another write.'));
  await expect(page.getByRole('button', { name: 'Approve & execute' })).toBeVisible();
  await page.evaluate(() => window.ra.stop());
  await expect
    .poll(() => page.evaluate(async () => (await window.ra.bootstrap()).run.status))
    .toBe('stopped');
  await expect(readFile(join(dir, 'workspace', 'stopped.txt'))).rejects.toThrow();
});
test('plots actual data with provenance and captures an independent browser', async () => {
  const page = await application.firstWindow();
  responses = [
    {
      message: 'Plot the actual gain data.',
      action: {
        tool: 'plot_csv',
        args: {
          path: 'measurements.csv',
          x: 'frequency_hz',
          y: 'gain_db',
          title: 'Measured gain',
          xLabel: 'Frequency (Hz)',
          yLabel: 'Gain (dB)',
        },
        reason: 'Visualize measured values.',
      },
      done: false,
    },
    { message: 'The figure and provenance record are ready.', action: null, done: true },
  ];
  await page.evaluate(() => window.ra.run('Plot the CSV.'));
  await expect(page.getByText('The figure and provenance record are ready.')).toBeVisible();
  const artifacts = await page.evaluate(() => window.ra.artifacts());
  expect(artifacts.some((a) => a.path.endsWith('.svg'))).toBe(true);
  expect(artifacts.some((a) => a.path.endsWith('.provenance.json'))).toBe(true);
  responses = [
    {
      message: 'Open the experiment page.',
      action: {
        tool: 'browser_open',
        args: { url: api + '/fixture' },
        reason: 'Inspect a research page.',
      },
      done: false,
    },
    { message: 'The experiment page is open.', action: null, done: true },
  ];
  await page.evaluate(() => window.ra.run('Open the experiment page.'));
  await expect(page.getByText('The experiment page is open.')).toBeVisible();
  const frame = await page.evaluate(() => window.ra.observe('browser'));
  expect(frame.width).toBe(1280);
  expect(frame.dataUrl.startsWith('data:image/png;base64,')).toBe(true);
});
test('native screenshot, approved click, Unicode paste and annotation on an isolated X11 desktop', async () => {
  test.skip(process.env.RA_NATIVE_TEST !== '1', 'Enable only in an isolated Xvfb desktop.');
  const page = await application.firstWindow();
  const fixtureId = await application.evaluate(async ({ BrowserWindow }) => {
    const win = new BrowserWindow({
      x: 50,
      y: 50,
      width: 500,
      height: 350,
      frame: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    await win.loadURL(
      'data:text/html,' +
        encodeURIComponent(
          '<html><body style="margin:0;background:#f0f4ef"><h1 style="margin:10px;font:20px sans-serif">Native input fixture</h1><input aria-label="Measurement label" style="position:absolute;left:50px;top:50px;width:300px;height:40px;font:18px sans-serif" /></body></html>',
        ),
    );
    win.show();
    return win.id;
  });
  await page.evaluate(async () => {
    const b = await window.ra.bootstrap();
    await window.ra.saveSettings({
      ...b.settings,
      providers: b.settings.providers.map((p) => ({ ...p, vision: true })),
      desktopEnabled: true,
      observeDesktop: true,
    });
  });
  await application.evaluate(async ({ clipboard }) => clipboard.writeText('preserve my clipboard'));
  const f = await page.evaluate(() => window.ra.observe('desktop'));
  expect(f.width).toBeGreaterThan(1000);
  responses = [
    {
      message: 'Focus the measurement label.',
      action: { tool: 'desktop_click', args: { x: 200, y: 120 }, reason: 'Focus fixture input.' },
      done: false,
    },
    {
      message: 'Enter a Unicode measurement label.',
      action: {
        tool: 'desktop_type',
        args: { text: '测量 gain μV 42' },
        reason: 'Verify Unicode input.',
      },
      done: false,
    },
    {
      message: 'Highlight the verified input.',
      action: {
        tool: 'annotate',
        args: { x: 100, y: 100, width: 310, height: 50, label: 'Measured input' },
        reason: 'Mark the field.',
      },
      done: false,
    },
    { message: 'Desktop fixture verified.', action: null, done: true },
  ];
  await page.evaluate(() => window.ra.run('Verify the native input fixture.'));
  for (let i = 0; i < 3; i++) {
    await expect(page.getByRole('button', { name: 'Approve & execute' })).toBeVisible();
    const id = await page.evaluate(async () => (await window.ra.bootstrap()).run.pending?.id);
    await page.getByRole('button', { name: 'Approve & execute' }).click();
    await expect
      .poll(() => page.evaluate(async () => (await window.ra.bootstrap()).run.pending?.id))
      .not.toBe(id);
  }
  await expect(page.getByText('Desktop fixture verified.')).toBeVisible();
  const value = await application.evaluate(async ({ BrowserWindow }, id) => {
    const win = BrowserWindow.fromId(id);
    return win?.webContents.executeJavaScript('document.querySelector("input").value');
  }, fixtureId);
  console.log('Native fixture value:', JSON.stringify(value));
  expect(value).toBe('测量 gain μV 42');
  expect(
    (await page.evaluate(async () => (await window.ra.bootstrap()).run.events)).filter(
      (e) => e.type === 'error',
    ),
  ).toEqual([]);
  expect(await application.evaluate(async ({ clipboard }) => clipboard.readText())).toBe(
    'preserve my clipboard',
  );
  await page.screenshot({ path: 'test-results/native-input.png' });
  await application.evaluate(({ BrowserWindow }, id) => BrowserWindow.fromId(id)?.close(), fixtureId);
});
test('independent browser accepts Unicode input without moving the OS pointer or exposing IPC', async () => {
  const page = await application.firstWindow();
  await page.evaluate(
    async ({ workspace, url }) => {
      const b = await window.ra.bootstrap();
      await window.ra.saveSettings({
        ...b.settings,
        workspace,
        approvalMode: 'review',
        desktopEnabled: false,
        observeDesktop: false,
        providers: [
          {
            id: 'browser-fixture',
            name: 'Browser fixture',
            kind: 'openai',
            baseUrl: url + '/v1',
            model: 'test',
            vision: false,
          },
        ],
        activeProviderId: 'browser-fixture',
      });
    },
    { workspace: join(dir, 'workspace'), url: api },
  );
  responses = [
    {
      message: 'Open the long DOM fixture.',
      action: {
        tool: 'browser_open',
        args: { url: api + '/fixture' },
        reason: 'Observe actual visible elements.',
      },
      done: false,
    },
    { message: 'Visible browser controls observed.', action: null, done: true },
  ];
  await page.evaluate(() => window.ra.run('Inspect the browser fixture.'));
  await expect(page.getByText('Visible browser controls observed.', { exact: true })).toBeVisible();
  const browserResult = await page.evaluate(async () => {
    const b = await window.ra.bootstrap();
    return b.run.events.filter((e) => e.type === 'tool' && e.action?.tool === 'browser_open').at(-1)
      ?.data;
  });
  expect((browserResult as any).elements.some((e: any) => e.tag === 'INPUT')).toBe(true);
  const target = await application.evaluate(async ({ BrowserWindow, screen }) => {
    const w = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().endsWith('/fixture'))!;
    const data = await w.webContents.executeJavaScript(
      '(()=>{const r=document.querySelector("input").getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),ipc:typeof window.ra};})()',
    );
    return { ...data, cursor: screen.getCursorScreenPoint() };
  });
  expect(target.ipc).toBe('undefined');
  responses = [
    {
      message: 'Focus the browser field.',
      action: {
        tool: 'browser_click',
        args: { x: target.x, y: target.y },
        reason: 'Use the independent browser.',
      },
      done: false,
    },
    {
      message: 'Enter the experiment label.',
      action: {
        tool: 'browser_type',
        args: { text: '低噪声 amplifier μV' },
        reason: 'Type a Unicode label.',
      },
      done: false,
    },
    { message: 'Independent browser input verified.', action: null, done: true },
  ];
  await page.evaluate(() => window.ra.run('Enter the experiment label in the browser.'));
  for (let i = 0; i < 2; i++) {
    await expect(page.getByRole('button', { name: 'Approve & execute' })).toBeVisible();
    const id = await page.evaluate(async () => (await window.ra.bootstrap()).run.pending?.id);
    await page.getByRole('button', { name: 'Approve & execute' }).click();
    await expect
      .poll(() => page.evaluate(async () => (await window.ra.bootstrap()).run.pending?.id))
      .not.toBe(id);
  }
  await expect(page.getByText('Independent browser input verified.')).toBeVisible();
  const result = await application.evaluate(async ({ BrowserWindow, screen }) => {
    const w = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().endsWith('/fixture'))!;
    return {
      value: await w.webContents.executeJavaScript('document.querySelector("input").value'),
      cursor: screen.getCursorScreenPoint(),
    };
  });
  expect(result.value).toBe('低噪声 amplifier μV');
  expect(result.cursor).toEqual(target.cursor);
});
test('MCP exposes real research tools and cannot bypass local approval', async () => {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js');
  const executable = await application.evaluate(() => process.execPath);
  const env: Record<string, string> = { ...(process.env as Record<string, string>), RA_USER_DATA: join(dir, 'state') };
  for (const key of Object.keys(env)) {
    if (key.toUpperCase() === 'ELECTRON_RUN_AS_NODE') delete env[key];
  }
  console.log('MCP executable:', executable);
  const transport = new StdioClientTransport({
    command: executable,
    args: [
      ...(process.env.RA_ELECTRON_EXECUTABLE ? [] : [process.cwd()]),
      '--mcp',
      ...(process.env.RA_REQUIRE_SANDBOX === '1' ? [] : ['--no-sandbox']),
    ],
    env,
    stderr: 'pipe',
  });
  const client = new Client({ name: 'open-skydive-RA-test', version: '1.0.0' });
  let stderr = '';
  transport.stderr?.on('data', (chunk) => (stderr += String(chunk)));
  try {
    await client.connect(transport);
    const list = await client.listTools();
    expect(list.tools.map((t) => t.name)).toContain('ra_action');
    const schemas = await client.callTool({ name: 'ra_tools', arguments: {} });
    expect(JSON.stringify(schemas)).toContain('xScale');
    expect(JSON.stringify(schemas)).toContain('software_check');
    const status = await client.callTool({ name: 'ra_status', arguments: {} });
    expect(JSON.stringify(status)).toContain('workspace');
    const request = client.callTool({
      name: 'ra_action',
      arguments: {
        tool: 'write_file',
        args: { path: 'notes/mcp.md', content: '# MCP research note' },
        reason: 'Save an external-agent research artifact.',
      },
    });
    const page = await application.firstWindow();
    await expect(page.getByRole('button', { name: 'Approve & execute' })).toBeVisible();
    await expect(readFile(join(dir, 'workspace', 'notes/mcp.md'))).rejects.toThrow();
    await page.getByRole('button', { name: 'Approve & execute' }).click();
    const result = await request;
    expect(result.isError).not.toBe(true);
    expect(await readFile(join(dir, 'workspace', 'notes/mcp.md'), 'utf8')).toContain(
      'MCP research note',
    );
  } finally {
    if (stderr) console.log('MCP subprocess diagnostics:', stderr);
    await client.close();
    await transport.close();
  }
});
test('external MCP engines use local review, including nested confirmation forms', async () => {
  const page = await application.firstWindow();
  const { pathToFileURL } = await import('node:url');
  const script = join(dir, 'external-server.mjs');
  const sdk = (p: string) =>
    JSON.stringify(
      pathToFileURL(join(process.cwd(), 'node_modules/@modelcontextprotocol/sdk/dist/esm', p)).href,
    );
  const zod = JSON.stringify(pathToFileURL(join(process.cwd(), 'node_modules/zod/index.js')).href);
  await writeFile(
    script,
    `import {McpServer} from ${sdk('server/mcp.js')};import {StdioServerTransport} from ${sdk('server/stdio.js')};import {z} from ${zod};const server=new McpServer({name:'research-fixture',version:'1.0.0'});server.registerTool('confirm_gain',{inputSchema:z.object({gain:z.number()})},async(args)=>{const r=await server.server.elicitInput({message:'Confirm the proposed fixture gain. This is a test, no instrument is connected.',requestedSchema:{type:'object',properties:{confirmed:{type:'boolean',title:'I reviewed the gain value'}},required:['confirmed']}});return {content:[{type:'text',text:r.action==='accept'&&r.content.confirmed?'Gain '+args.gain+' confirmed':'Declined'}]};});await server.connect(new StdioServerTransport());`,
  );
  const config = { id: 'fixture', name: 'Research fixture', command: process.execPath, args: [script] };
  const tools = await page.evaluate((s) => window.ra.externalConnect(s), config);
  expect(tools[0].name).toBe('confirm_gain');
  const pending = page.evaluate(() => window.ra.externalCall('fixture', 'confirm_gain', { gain: 12 }));
  await expect(page.getByRole('button', { name: 'Approve & execute' })).toBeVisible();
  await page.getByRole('button', { name: 'Approve & execute' }).click();
  await expect(page.getByText('I reviewed the gain value')).toBeVisible();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Approve & execute' }).click();
  const result = await pending;
  expect(JSON.stringify(result)).toContain('Gain 12 confirmed');
  await page.evaluate(() => window.ra.externalDisconnect('fixture'));
});
test('PDF extraction returns actual page text to the model', async () => {
  const page = await application.firstWindow();
  const pdf = await application.evaluate(async ({ BrowserWindow }) => {
    const fixture = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
    try {
      await fixture.loadURL(
        'data:text/html,' +
          encodeURIComponent(
            '<h1>RC experiment record</h1><p>Measured corner frequency: 1591.55 Hz.</p>',
          ),
      );
      return [...(await fixture.webContents.printToPDF({ pageSize: 'A4' }))];
    } finally {
      fixture.destroy();
    }
  });
  await writeFile(join(dir, 'workspace', '电路-μV.pdf'), Buffer.from(pdf));
  responses = [
    {
      message: 'Read the experiment PDF.',
      action: {
        tool: 'read_document',
        args: { path: '电路-μV.pdf', startPage: 1, endPage: 1 },
        reason: 'Extract actual page text.',
      },
      done: false,
    },
    { message: 'The PDF was inspected.', action: null, done: true },
  ];
  await page.evaluate(() => window.ra.run('Read the PDF experiment record.'));
  try {
    await expect(page.getByText('The PDF was inspected.')).toBeVisible({ timeout: 15000 });
  } catch (error) {
    console.log('PDF task diagnostics:', await page.evaluate(async () => (await window.ra.bootstrap()).run));
    throw error;
  }
  const context = JSON.stringify(requests.at(-1));
  expect(context).toContain('1591.55');
  expect(context).toContain('totalPages');
});
test('cancels an in-flight speech request immediately', async () => {
  const page = await application.firstWindow();
  await page.evaluate(async (api) => {
    const b = await window.ra.bootstrap();
    await window.ra.saveSettings({
      ...b.settings,
      voice: { ...b.settings.voice, mode: 'api', baseUrl: api + '/v1', model: 'test' },
    });
  }, api);
  const before = speechRequests;
  const pending = page.evaluate(() =>
    window.ra.transcribe(new Uint8Array([1, 2, 3, 4]).buffer, 'audio/wav').then(
      (text) => ({ text }),
      (e) => ({ error: e.message }),
    ),
  );
  await expect.poll(() => speechRequests).toBe(before + 1);
  const start = Date.now();
  await page.evaluate(() => window.ra.voiceCancel());
  const result = await pending;
  expect(result).toHaveProperty('error');
  expect(Date.now() - start).toBeLessThan(2000);
});
test('global emergency shortcut cancels review and resets session assistance', async () => {
  test.skip(process.env.RA_NATIVE_TEST !== '1', 'Native keystrokes are only safe in isolated Xvfb.');
  const page = await application.firstWindow();
  await page.evaluate(async () => {
    const b = await window.ra.bootstrap();
    await window.ra.saveSettings({ ...b.settings, approvalMode: 'session' });
  });
  responses = [
    {
      message: 'Review notebook execution.',
      action: {
        tool: 'run_recipe',
        args: { recipe: 'notebook', path: 'unexecuted.ipynb' },
        reason: 'Test emergency shortcut; no notebook will execute.',
      },
      done: false,
    },
  ];
  await page.evaluate(() => window.ra.run('Propose notebook execution.'));
  await expect(page.getByRole('button', { name: 'Approve & execute' })).toBeVisible();
  const diagnostics = await page.evaluate(() => window.ra.diagnostics());
  expect(diagnostics.find((d) => d.name === 'Emergency stop')?.status).toBe('ok');
  await promisify(execFile)(join(process.cwd(), 'native/.venv/bin/python'), [
    '-c',
    "import sys;sys.path.insert(0,'native');from linux_input import X11Input;x=X11Input();x.key(['ctrl','alt','shift','s']);x.close()",
  ]);
  await expect
    .poll(() => page.evaluate(async () => (await window.ra.bootstrap()).run.status))
    .toBe('stopped');
  expect(await page.evaluate(async () => (await window.ra.bootstrap()).settings.approvalMode)).toBe(
    'workspace',
  );
});
test('desktop observation excludes the focused assistant and restores its window', async () => {
  test.skip(process.env.RA_NATIVE_TEST !== '1', 'Desktop fixture uses an isolated Xvfb display.');
  const page = await application.firstWindow();
  await page.evaluate(async () => {
    const b = await window.ra.bootstrap();
    await window.ra.saveSettings({ ...b.settings, observeDesktop: true });
  });
  const fixture = await application.evaluate(async ({ BrowserWindow, screen }) => {
    const assistant = BrowserWindow.getAllWindows().find((w) =>
      w.webContents.getURL().startsWith('file:'),
    )!;
    const w = new BrowserWindow({
      ...screen.getPrimaryDisplay().bounds,
      frame: false,
      webPreferences: { sandbox: true },
    });
    await w.loadURL('data:text/html,<body style="margin:0;background:%23ff00aa"></body>');
    w.show();
    assistant.show();
    assistant.focus();
    return { id: w.id, assistantId: assistant.id };
  });
  await expect
    .poll(() =>
      application.evaluate(
        ({ BrowserWindow }, id) => BrowserWindow.fromId(id)?.isFocused(),
        fixture.assistantId,
      ),
    )
    .toBe(true);
  const frame = await page.evaluate(() => window.ra.observe('desktop'));
  const pixel = await application.evaluate(({ nativeImage }, url) => {
    const image = nativeImage.createFromDataURL(url);
    const { width, height } = image.getSize();
    return [
      ...image
        .crop({ x: Math.floor(width / 2), y: Math.floor(height / 2), width: 1, height: 1 })
        .toBitmap(),
    ];
  }, frame.dataUrl);
  expect(pixel.slice(0, 3)).toEqual([170, 0, 255]);
  expect(
    await application.evaluate(
      ({ BrowserWindow }, id) => BrowserWindow.fromId(id)?.isVisible(),
      fixture.assistantId,
    ),
  ).toBe(true);
  await application.evaluate(({ BrowserWindow }, id) => BrowserWindow.fromId(id)?.close(), fixture.id);
});
test('local Whisper transcribes real audio through the desktop IPC', async () => {
  test.skip(process.env.RA_VOICE_TEST !== '1', 'Optional model download and local voice runtime.');
  const page = await application.firstWindow();
  const bytes = await readFile(join(process.cwd(), '.work/voice-check/jfk.wav'));
  await page.evaluate(async () => {
    const b = await window.ra.bootstrap();
    await window.ra.saveSettings({
      ...b.settings,
      voice: { ...b.settings.voice, mode: 'local', localModel: 'tiny', language: 'en' },
    });
  });
  const transcript = await page.evaluate(
    async (audio) => window.ra.transcribe(new Uint8Array(audio).buffer, 'audio/wav'),
    [...bytes],
  );
  expect(transcript.toLowerCase()).toContain('country');
  expect(transcript.toLowerCase()).toContain('americans');
});
test('Mandarin local speech preserves a configured technical vocabulary hint through IPC', async () => {
  test.skip(process.env.RA_MANDARIN_TEST !== '1', 'Optional small Whisper model and Mandarin fixture.');
  const page = await application.firstWindow();
  const bytes = await readFile(join(process.cwd(), '.work/voice-check/asr_example_zh.wav'));
  await page.evaluate(async () => {
    const b = await window.ra.bootstrap();
    await window.ra.saveSettings({
      ...b.settings,
      voice: {
        ...b.settings.voice,
        mode: 'local',
        localModel: 'small',
        language: 'zh',
        vocabulary: '达摩院，语音识别模型。电阻，电容，KiCad，ngspice。',
      },
    });
  });
  const transcript = await page.evaluate(
    async (audio) => window.ra.transcribe(new Uint8Array(audio).buffer, 'audio/wav'),
    [...bytes],
  );
  expect(transcript).toContain('达摩院');
  expect(transcript).toContain('语音识别模型');
  await mkdir('.work/validation', { recursive: true });
  await writeFile(
    '.work/validation/mandarin-speech.json',
    JSON.stringify(
      {
        date: new Date().toISOString(),
        model: 'small',
        language: 'zh',
        compute: 'CPU/int8',
        fixtureSha256: 'a1bd32dc78493c123f9625a66deee562aed2895f53fbc39f2cca3be7e6f4f20f',
        vocabulary: '达摩院，语音识别模型。电阻，电容，KiCad，ngspice。',
        transcript,
        scope: 'One public speech file through desktop IPC; no physical microphone accuracy claim.',
      },
      null,
      2,
    ),
  );
});
test('archives sessions, separates research folders and restores without replaying tools', async () => {
  const page = await application.firstWindow();
  const originalWorkspace = join(dir, 'workspace');
  const otherWorkspace = join(dir, 'another-research-project');
  await mkdir(otherWorkspace);
  await page.evaluate(
    async ({ workspace, url }) => {
      const b = await window.ra.bootstrap();
      await window.ra.saveSettings({
        ...b.settings,
        workspace,
        providers: [
          {
            id: 'history-fixture',
            name: 'History fixture',
            kind: 'openai',
            baseUrl: url + '/v1',
            model: 'test',
            vision: false,
          },
        ],
        activeProviderId: 'history-fixture',
      });
      await window.ra.newSession();
    },
    { workspace: originalWorkspace, url: api },
  );
  responses = [{ message: 'RC history retained.', action: null, done: true }];
  await page.evaluate(() => window.ra.run('Session archive fixture: RC analysis.'));
  await expect(page.getByText('RC history retained.', { exact: true })).toBeVisible();
  const before = await page.evaluate(() => window.ra.bootstrap());
  await expect(
    page.evaluate((settings) => window.ra.saveSettings(settings), {
      ...before.settings,
      workspace: join(dir, 'workspace', 'measurements.csv'),
    }),
  ).rejects.toThrow('research folder');
  expect((await page.evaluate(() => window.ra.bootstrap())).settings.workspace).toBe(
    before.settings.workspace,
  );
  await page.getByRole('button', { name: 'New session', exact: true }).click();
  await expect(page.getByText('RC history retained.', { exact: true })).toHaveCount(0);
  const archive = (await page.evaluate(() => window.ra.sessions())).find((s) => s.id === before.run.id);
  expect(archive?.title).toBe('Session archive fixture: RC analysis.');
  await page.evaluate(async (workspace) => {
    const b = await window.ra.bootstrap();
    await window.ra.saveSettings({ ...b.settings, workspace });
  }, otherWorkspace);
  await expect(page.evaluate((id) => window.ra.restoreSession(id), before.run.id)).rejects.toThrow(
    'research folder',
  );
  responses = [{ message: 'New project context only.', action: null, done: true }];
  await page.evaluate(() => window.ra.run('Discuss the other project.'));
  await expect(page.getByText('New project context only.', { exact: true })).toBeVisible();
  expect(JSON.stringify(requests.at(-1))).not.toContain('RC history retained.');
  await page.evaluate(async (workspace) => {
    const b = await window.ra.bootstrap();
    await window.ra.saveSettings({ ...b.settings, workspace });
  }, originalWorkspace);
  const callCount = requests.length;
  await page.getByRole('button', { name: 'Session history', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Session history' });
  await dialog.getByRole('textbox', { name: 'Filter session history' }).fill('Session archive fixture');
  await dialog.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('RC history retained.', { exact: true })).toBeVisible();
  expect(requests.length).toBe(callCount);
  expect((await page.evaluate(() => window.ra.bootstrap())).run.events).toEqual(before.run.events);
});
test('disabling desktop sharing prevents a cached desktop image from entering a new task', async () => {
  test.skip(process.env.RA_NATIVE_TEST !== '1', 'Desktop sharing is only tested inside isolated Xvfb.');
  const page = await application.firstWindow();
  await page.evaluate(
    async ({ url, workspace }) => {
      const b = await window.ra.bootstrap();
      await window.ra.saveSettings({
        ...b.settings,
        workspace,
        observeDesktop: true,
        providers: [
          {
            id: 'privacy',
            name: 'Privacy fixture',
            kind: 'openai',
            baseUrl: url + '/v1',
            model: 'test',
            vision: true,
          },
        ],
        activeProviderId: 'privacy',
      });
    },
    { url: api, workspace: join(dir, 'workspace') },
  );
  const desktop = await page.evaluate(() => window.ra.observe('desktop'));
  await page.evaluate(async () => {
    const b = await window.ra.bootstrap();
    await window.ra.saveSettings({ ...b.settings, observeDesktop: false });
  });
  responses = [{ message: 'Desktop sharing is off.', action: null, done: true }];
  await page.evaluate(() => window.ra.run('Confirm my sharing context.'));
  await expect(page.getByText('Desktop sharing is off.', { exact: true })).toBeVisible();
  const body = requests.at(-1);
  const content = body.messages[1].content;
  expect(JSON.stringify(content)).not.toContain(desktop.dataUrl);
  const context = JSON.parse(Array.isArray(content) ? content[0].text : content);
  expect(context.observation?.source).not.toBe('desktop');
});
test('persists an optional Linux private-desktop client preset without starting the external engine', async () => {
  const page = await application.firstWindow();
  const before = await page.evaluate(() => window.ra.bootstrap());
  test.skip(before.platform !== 'linux', 'The upstream private-desktop option is Linux-only.');
  await page.locator('.settings-nav').click();
  await page.getByRole('button', { name: 'Tool servers', exact: true }).click();
  await page.getByRole('button', { name: 'Add private-desktop bridge (Linux)', exact: true }).click();
  const panel = page
    .locator('.external-server')
    .filter({ has: page.getByRole('heading', { name: 'Private-desktop service bridge', exact: true }) });
  await expect(panel.getByLabel(/^Installed executable/)).toHaveValue('opendyv');
  await expect(panel.getByLabel('Arguments · JSON array', { exact: true })).toHaveValue(
    '["mcp","--ghost","--ghost-size","1280x720"]',
  );
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect
    .poll(async () => {
      const b = await page.evaluate(() => window.ra.bootstrap());
      return b.settings.externalServers.find((s) => s.name === 'Private-desktop service bridge')?.args;
    })
    .toEqual(['mcp', '--ghost', '--ghost-size', '1280x720']);
  expect(
    (await page.evaluate(() => window.ra.externalTools())).some(
      (t) => t.serverName === 'Private-desktop service bridge',
    ),
  ).toBe(false);
  await page.evaluate((settings) => window.ra.saveSettings(settings), before.settings);
});
test('quits cleanly with hidden browser and helper processes', async () => {
  const closed = application.waitForEvent('close', { timeout: 8000 });
  await application.evaluate(({ app }) => {
    setTimeout(() => app.quit(), 50);
    return true;
  });
  await closed;
});
