import { app, clipboard, ClipboardItem } from 'electron';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { runProcess } from '../core/process';
import { runtimePython } from './runtime-setup';
export function nativeCommand(pythonOnly = false) {
  const root = app.isPackaged ? process.resourcesPath : app.getAppPath();
  const binary = join(
    root,
    'native-bin',
    `${process.platform}-${process.arch}`,
    process.platform === 'win32' ? 'ra-native.exe' : 'ra-native',
  );
  if (!pythonOnly && existsSync(binary)) return { command: binary, prefix: [] };
  const embedded = join(root, 'native-runtime', 'windows-x64', 'python.exe');
  if (!pythonOnly && process.platform === 'win32' && existsSync(embedded))
    return { command: embedded, prefix: [join(root, 'native', 'bridge.py')] };
  const local = join(
    root,
    'native',
    '.venv',
    process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
  );
  return {
    command:
      process.env.RA_PYTHON ||
      (existsSync(runtimePython())
        ? runtimePython()
        : existsSync(local)
          ? local
          : process.platform === 'win32'
            ? 'python'
            : 'python3'),
    prefix: [join(root, 'native', 'bridge.py')],
  };
}
export async function nativeCall(
  action: string,
  args: Record<string, unknown> = {},
  signal?: AbortSignal,
) {
  const { command, prefix } = nativeCommand();
  const result = await runProcess(command, prefix, {
    input: JSON.stringify({ action, args }),
    signal,
    timeout: action === 'transcribe' ? 180000 : 10000,
  });
  if (result.code !== 0)
    throw new Error(
      `Desktop helper unavailable: ${result.stderr.slice(-800) || result.stdout.slice(-800)}. Run npm run native:setup.`,
    );
  let data;
  try {
    data = JSON.parse(result.stdout);
  } catch {
    throw new Error('Desktop helper returned an invalid response.');
  }
  if (data.error) throw new Error(data.error);
  return data.result;
}
export async function pasteDesktop(text: string, signal?: AbortSignal) {
  const read = await clipboard.read();
  const saved = await Promise.all(
    read.map(async (item) => {
      const data: Record<string, Blob | Electron.ClipboardBookmark> = {};
      for (const type of item.types) data[type] = await item.getType(type);
      return new ClipboardItem(data);
    }),
  );
  await clipboard.writeText(text);
  try {
    return await nativeCall('paste', {}, signal);
  } finally {
    await new Promise((r) => setTimeout(r, 150));
    if ((await clipboard.readText()) === text) {
      clipboard.clear();
      if (saved.length) await clipboard.write(saved);
    }
  }
}
