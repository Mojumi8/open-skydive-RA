import type { Diagnostic } from '../../shared/types';
import { softwareExecutable } from '../core/executables';
import { runProcess } from '../core/process';
/** Fixed version probes only; no model-generated command or program arguments. */
export async function softwareDiagnostics(signal?: AbortSignal): Promise<Diagnostic[]> {
  const probes = [
    { name: 'ngspice', command: 'ngspice', args: ['--version'] },
    { name: 'kicad-cli', command: 'kicad-cli', args: ['version'] },
    { name: 'jupyter', command: process.env.RA_JUPYTER || 'jupyter', args: ['nbconvert', '--version'] },
    {
      name: 'python',
      command: process.env.RA_RESEARCH_PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),
      args: ['-m', 'pytest', '--version'],
    },
    { name: 'iverilog', command: 'iverilog', args: ['-V'] },
  ];
  return Promise.all(
    probes.map(async (p) => {
      try {
        const result = await runProcess(softwareExecutable(p.command), p.args, {
          signal,
          timeout: 7000,
        });
        const lines = (result.stdout + '\n' + result.stderr)
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        const detail =
          lines.find((s) => /version|pytest|^\d+\.\d+/i.test(s)) ||
          lines[0] ||
          'Version probe returned no text.';
        return {
          name: p.name,
          status: result.code === 0 ? 'ok' : 'warning',
          detail: detail.slice(0, 400),
        } as Diagnostic;
      } catch (e) {
        if (signal?.aborted) throw e;
        return {
          name: p.name,
          status: 'warning',
          detail:
            (e as NodeJS.ErrnoException).code === 'ENOENT'
              ? 'Not found. Install this optional program and make it available on PATH, or configure its executable override.'
              : (e as Error).message,
        } as Diagnostic;
      }
    }),
  );
}
