import { _electron as electron, expect, test } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
test.skip(
  process.env.RA_MICROPHONE_TEST !== '1',
  'Optional simulated microphone + real local speech runtime.',
);
test('records a simulated microphone through VAD, transcribes locally and stops listening', async () => {
  const state = await mkdtemp(join(tmpdir(), 'ra-microphone-'));
  const app = await electron.launch({
    executablePath: process.env.RA_ELECTRON_EXECUTABLE || undefined,
    chromiumSandbox: process.env.RA_REQUIRE_SANDBOX === '1',
    args: [
      ...(process.env.RA_ELECTRON_EXECUTABLE ? [] : ['.']),
      ...(process.env.RA_REQUIRE_SANDBOX === '1' ? [] : ['--no-sandbox']),
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--use-file-for-fake-audio-capture=' + resolve('.work/voice-check/jfk.wav') + '%noloop',
    ],
    env: { ...process.env, RA_USER_DATA: state, ELECTRON_RUN_AS_NODE: '' },
  });
  try {
    const page = await app.firstWindow();
    await page.waitForSelector('.hero');
    await page.evaluate(async () => {
      const b = await window.ra.bootstrap();
      await window.ra.saveSettings({
        ...b.settings,
        voice: {
          ...b.settings.voice,
          mode: 'local',
          localModel: 'tiny',
          language: 'en',
          autoSubmit: false,
        },
      });
    });
    await page.reload();
    await page.getByRole('button', { name: 'Toggle assistant panel', exact: true }).click();
    await expect(page.locator('#voice-toggle')).toHaveCount(0);
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].webContents.send('ra:event', { type: 'voice-toggle' }),
    );
    await expect(page.locator('#voice-toggle')).toHaveAttribute('data-active', 'true');
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hide());
    await expect(page.getByRole('textbox', { name: 'Research instruction' })).toHaveValue(
      /country|Americans/i,
      { timeout: 40000 },
    );
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].show());
    await page.screenshot({ path: 'test-results/voice-capture.png' });
    await page.getByRole('button', { name: 'Toggle assistant panel', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Stop microphone', exact: true })).toBeVisible();
    await page.evaluate(() => window.ra.stop());
    await expect(page.getByRole('button', { name: 'Stop microphone', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Toggle assistant panel', exact: true }).click();
    await expect(page.locator('#voice-toggle')).toHaveAttribute('data-active', 'false');
    await expect(page.locator('.voice-status')).toHaveCount(0);
    expect((await page.evaluate(() => window.ra.artifacts())).length).toBe(0);
  } finally {
    await app.evaluate(({ app }) => app.quit()).catch(() => {});
    await app.close().catch(() => {});
    await rm(state, { recursive: true, force: true });
  }
});
test('ends listening and shows a useful error when the microphone track disconnects', async () => {
  const state = await mkdtemp(join(tmpdir(), 'ra-mic-disconnect-'));
  const app = await electron.launch({
    executablePath: process.env.RA_ELECTRON_EXECUTABLE || undefined,
    chromiumSandbox: process.env.RA_REQUIRE_SANDBOX === '1',
    args: [
      ...(process.env.RA_ELECTRON_EXECUTABLE ? [] : ['.']),
      ...(process.env.RA_REQUIRE_SANDBOX === '1' ? [] : ['--no-sandbox']),
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
    env: { ...process.env, RA_USER_DATA: state, ELECTRON_RUN_AS_NODE: '' },
  });
  try {
    const page = await app.firstWindow();
    await page.waitForSelector('.hero');
    await page.evaluate(() => {
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (options) => {
        const stream = await original(options);
        (window as any).__fixtureMicrophone = stream;
        return stream;
      };
    });
    await page.locator('#voice-toggle').click();
    await expect(page.locator('#voice-toggle')).toHaveAttribute('data-active', 'true');
    await expect(page.locator('.voice-status')).toContainText('Listening');
    await page.evaluate(() => {
      const track = (window as any).__fixtureMicrophone.getAudioTracks()[0];
      track.stop();
      track.dispatchEvent(new Event('ended'));
    });
    await expect(page.locator('#voice-toggle')).toHaveAttribute('data-active', 'false');
    await expect(page.getByRole('alert')).toContainText('Microphone disconnected');
    expect(
      await page.evaluate(() =>
        (window as any).__fixtureMicrophone
          .getTracks()
          .every((t: MediaStreamTrack) => t.readyState === 'ended'),
      ),
    ).toBe(true);
    await expect(page.getByRole('button', { name: 'Stop microphone', exact: true })).toHaveCount(0);
  } finally {
    await app.evaluate(({ app }) => app.quit()).catch(() => {});
    await app.close().catch(() => {});
    await rm(state, { recursive: true, force: true });
  }
});
