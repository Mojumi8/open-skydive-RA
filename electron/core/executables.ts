import { existsSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
/** npm .cmd shims are not executed through cmd.exe: resolve known JS entry points instead. */
export function cliExecutable(command: string, kind: 'codex-cli' | 'claude-cli') {
  if (process.platform !== 'win32') return { command, args: [] as string[], env: process.env };
  const stem = command.replace(/\.(cmd|exe)$/i, '');
  const paths =
    command.includes('\\') || command.includes('/')
      ? [dirname(command)]
      : (process.env.PATH || '').split(';');
  const name = basename(stem);
  for (const path of paths) {
    const exe = join(path, name + '.exe');
    if (existsSync(exe)) return { command: exe, args: [] as string[], env: process.env };
  }
  for (const path of paths) {
    const entry = join(
      path,
      'node_modules',
      ...(kind === 'codex-cli'
        ? ['@openai', 'codex', 'bin', 'codex.js']
        : ['@anthropic-ai', 'claude-code', 'cli.js']),
    );
    if (existsSync(entry))
      return {
        command: process.execPath,
        args: [entry],
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      };
  }
  if (/\.cmd$/i.test(command))
    throw new Error(
      'Select a native .exe or install the standard Codex/Claude CLI. Arbitrary Windows command shims are not run through a shell.',
    );
  return { command, args: [] as string[], env: process.env };
}
export function softwareExecutable(name: string) {
  const override = process.env[`RA_${name.toUpperCase().replaceAll('-', '_')}`];
  if (override) return override;
  if (process.platform === 'darwin') {
    const known: Record<string, string[]> = {
      'kicad-cli': ['/Applications/KiCad/KiCad.app/Contents/MacOS/kicad-cli'],
      ngspice: ['/opt/homebrew/bin/ngspice', '/usr/local/bin/ngspice'],
      iverilog: ['/opt/homebrew/bin/iverilog', '/usr/local/bin/iverilog'],
    };
    return known[name]?.find(existsSync) || name;
  }
  if (process.platform === 'win32' && name === 'kicad-cli') {
    const roots = [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(
      Boolean,
    ) as string[];
    for (const root of roots)
      for (const version of ['10.0', '9.0', '8.0']) {
        const path = join(root, 'KiCad', version, 'bin', 'kicad-cli.exe');
        if (existsSync(path)) return path;
      }
  }
  return name;
}
