/** Isolated visual walkthrough; uses only copied original examples and no model account. */
import { _electron as electron } from 'playwright';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = await mkdtemp(join(tmpdir(), 'ra-visual-'));
const output = '.work/validation/screenshots';
await mkdir(output, { recursive: true });
await cp('examples', join(dir, 'research-examples'), { recursive: true });
let app;
try {
  app = await electron.launch({
    executablePath: process.env.RA_ELECTRON_EXECUTABLE || undefined,
    chromiumSandbox: true,
    args: [...(process.env.RA_ELECTRON_EXECUTABLE ? [] : ['.']), '--force-device-scale-factor=1'],
    env: { ...process.env, RA_USER_DATA: join(dir, 'state'), ELECTRON_RUN_AS_NODE: '' },
  });
  const page = await app.firstWindow();
  await page.waitForSelector('.hero');
  await page.evaluate(
    async (workspace) => {
      const b = await window.ra.bootstrap();
      await window.ra.saveSettings({ ...b.settings, workspace });
    },
    join(dir, 'research-examples'),
  );
  await page.reload();
  await page.waitForSelector('.hero');
  const report = [];
  for (const [width, height] of [
    [1440, 960],
    [1100, 720],
  ]) {
    await app.evaluate(
      ({ BrowserWindow }, { width, height }) =>
        BrowserWindow.getAllWindows()[0].setContentSize(width, height),
      { width, height },
    );
    for (const label of [
      'Workspace',
      'Literature',
      'Research lab',
      'Artifacts',
      'Monitors',
      'Settings',
    ]) {
      await page.locator('nav button,.settings-nav').filter({ hasText: label }).first().click();
      if (label === 'Research lab')
        await page.waitForFunction(
          () =>
            [...document.querySelectorAll('button')].some(
              (b) => b.textContent.trim() === 'Check availability' && !b.disabled,
            ),
          undefined,
          { timeout: 12000 },
        );
      for (const tab of label === 'Settings' ? [null, 'Voice', 'Tool servers'] : [null]) {
        if (tab) await page.getByRole('button', { name: tab, exact: true }).click();
        const name = label + (tab ? ' ' + tab : '');
        await page.locator('.main-content').evaluate((e) => {
          e.scrollTop = 0;
        });
        await page.screenshot({
          path: join(output, `${width}-${name.toLowerCase().replaceAll(' ', '-')}.png`),
        });
        const layout = await page.evaluate(() => {
          const selectors = ['.app-shell', '.main-content', '.assistant-panel'];
          return selectors.map((selector) => {
            const e = document.querySelector(selector);
            return { selector, width: e?.clientWidth, scrollWidth: e?.scrollWidth };
          });
        });
        if (layout.some((v) => v.width && v.scrollWidth > v.width + 2))
          throw new Error('Horizontal overflow: ' + JSON.stringify({ width, label: name, layout }));
        report.push({ width, height, page: name, layout });
      }
    }
  }
  await writeFile(
    join(output, 'layout-report.json'),
    JSON.stringify(
      {
        date: new Date().toISOString(),
        scope: 'Visual smoke walk; no live model or research data.',
        pages: report,
      },
      null,
      2,
    ),
  );
  console.log('Captured and checked', report.length, 'page/size combinations:', output);
} finally {
  if (app) {
    await app.evaluate(({ app }) => app.quit()).catch(() => {});
    await app.close().catch(() => {});
  }
  await rm(dir, { recursive: true, force: true });
}
