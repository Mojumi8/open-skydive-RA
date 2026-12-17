import { spawn } from 'node:child_process';
/** Bounded subprocess runner. Commands and arguments stay separate; no shell interpolation. */
export async function runProcess(
  command: string,
  args: string[],
  options: {
    cwd?: string;
    input?: string;
    signal?: AbortSignal;
    timeout?: number;
    env?: NodeJS.ProcessEnv;
  } = {},
) {
  return new Promise<{ stdout: string; stderr: string; code: number }>((resolve, reject) => {
    if (options.signal?.aborted) return reject(new Error('Cancelled'));
    const proc = spawn(command, args, {
      cwd: options.cwd,
      env: options.env || process.env,
      windowsHide: true,
      shell: false,
      detached: process.platform !== 'win32',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '',
      stderr = '',
      settled = false;
    const terminate = () => {
      if (!proc.pid) return;
      if (process.platform === 'win32') {
        const killer = spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], {
          windowsHide: true,
          stdio: 'ignore',
          shell: false,
        });
        killer.on('error', () => proc.kill());
        return;
      }
      try {
        process.kill(-proc.pid, 'SIGTERM');
      } catch {}
      const pid = proc.pid;
      setTimeout(() => {
        try {
          process.kill(-pid, 'SIGKILL');
        } catch {}
      }, 750).unref();
    };
    const finish = (err?: Error, code = 0) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', cancel);
      err ? reject(err) : resolve({ stdout, stderr, code });
    };
    const cancel = () => {
      terminate();
      finish(new Error('Cancelled'));
    };
    const timer = setTimeout(() => {
      terminate();
      finish(new Error(`Process timed out after ${options.timeout || 120000} ms`));
    }, options.timeout || 120000);
    options.signal?.addEventListener('abort', cancel, { once: true });
    proc.on('error', (e) => finish(e));
    proc.stdout.on('data', (b) => {
      stdout += b.toString();
      if (stdout.length > 8_000_000) {
        terminate();
        finish(new Error('Process output exceeded 8 MB'));
      }
    });
    proc.stderr.on('data', (b) => {
      stderr = (stderr + b.toString()).slice(-30000);
    });
    proc.on('close', (c) => finish(undefined, c ?? -1));
    proc.stdin.on('error', () => {});
    proc.stdin.end(options.input || '');
  });
}
