import { mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
mkdirSync('native-runtime', { recursive: true });
mkdirSync('native-bin/win32-x64', { recursive: true });
const python =
  process.env.RA_PYTHON ||
  join('native', '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
for (const args of [
  ['-m', 'pip', 'install', 'pyinstaller'],
  [
    '-m',
    'PyInstaller',
    '--clean',
    '--noconfirm',
    '--onefile',
    ...(process.platform === 'linux'
      ? ['--exclude-module', 'pyautogui', '--exclude-module', 'Xlib']
      : []),
    '--exclude-module',
    'mouseinfo',
    '--exclude-module',
    'tkinter',
    '--exclude-module',
    'faster_whisper',
    '--name',
    'ra-native',
    '--distpath',
    join('native-bin', `${process.platform}-${process.arch}`),
    '--workpath',
    '.work/native',
    '--specpath',
    '.work',
    'native/bridge.py',
  ],
]) {
  const r = spawnSync(python, args, { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status || 1);
}
