import { app } from 'electron';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { runProcess } from '../core/process';
export function runtimePython() {
  return join(
    app.getPath('userData'),
    'python-runtime',
    process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
  );
}
export async function setupRuntime(voice: boolean, signal: AbortSignal) {
  const root = app.isPackaged ? process.resourcesPath : app.getAppPath();
  const target = join(app.getPath('userData'), 'python-runtime');
  await mkdir(app.getPath('userData'), { recursive: true });
  let python = runtimePython();
  if (!existsSync(python)) {
    const candidates = process.env.RA_PYTHON
      ? [{ command: process.env.RA_PYTHON, args: [] }]
      : process.platform === 'win32'
        ? [
            { command: 'py', args: ['-3.12'] },
            { command: 'python', args: [] },
          ]
        : [
            { command: 'python3.12', args: [] },
            { command: 'python3.11', args: [] },
            { command: 'python3.13', args: [] },
            { command: 'python3', args: [] },
          ];
    let created = false;
    let error = '';
    for (const candidate of candidates) {
      try {
        const version = await runProcess(
          candidate.command,
          [
            ...candidate.args,
            '-c',
            'import sys;print(str(sys.version_info.major)+"."+str(sys.version_info.minor))',
          ],
          { signal, timeout: 10000 },
        );
        if (!['3.11', '3.12', '3.13'].includes(version.stdout.trim())) continue;
        const result = await runProcess(
          candidate.command,
          [...candidate.args, '-m', 'venv', '--copies', target],
          { signal, timeout: 90000 },
        );
        if (result.code === 0) {
          created = true;
          break;
        }
        error = result.stderr.slice(-500);
      } catch (e) {
        if (signal.aborted) throw e;
        error = (e as Error).message;
      }
    }
    if (!created)
      throw new Error(
        'Install Python 3.11–3.13 (3.12 recommended) with venv/pip, or select an API speech endpoint. Linux may need python3-venv. ' +
          error,
      );
  }
  const requirement = join(root, 'native', voice ? 'requirements-voice.txt' : 'requirements.txt');
  const result = await runProcess(
    python,
    ['-m', 'pip', 'install', '--disable-pip-version-check', '-r', requirement],
    { signal, timeout: 600000 },
  );
  if (result.code !== 0)
    throw new Error(
      'Optional runtime installation failed. ' +
        result.stderr.slice(-800).replace(/https?:\/\/[^\s/@]+:[^\s/@]+@/g, 'https://[redacted]@'),
    );
  return voice
    ? 'Local Whisper and document tools installed. The selected speech model downloads on its first use.'
    : 'Desktop input and document tools installed.';
}
