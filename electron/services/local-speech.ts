import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';
import { nativeCommand } from './native';
type Request = { resolve: (s: string) => void; reject: (e: Error) => void; timer: NodeJS.Timeout };
type Worker = { proc: ChildProcessWithoutNullStreams; pending: Map<string, Request> };
let current: Worker | undefined;
function stop(worker: Worker, error = new Error('Local speech cancelled')) {
  if (current === worker) current = undefined;
  for (const request of worker.pending.values()) {
    clearTimeout(request.timer);
    request.reject(error);
  }
  worker.pending.clear();
  worker.proc.kill();
}
function start() {
  if (current) return current;
  const { command, prefix } = nativeCommand(true);
  const proc = spawn(command, [...prefix, '--server'], {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
    shell: false,
  });
  const worker: Worker = { proc, pending: new Map() };
  current = worker;
  let stderr = '';
  proc.stderr.on('data', (b) => {
    stderr = (stderr + b.toString()).slice(-1000);
  });
  const lines = createInterface({ input: proc.stdout });
  lines.on('line', (line) => {
    try {
      const data = JSON.parse(line);
      const request = worker.pending.get(data.id);
      if (!request) return;
      clearTimeout(request.timer);
      worker.pending.delete(data.id);
      data.error ? request.reject(new Error(data.error)) : request.resolve(String(data.result));
    } catch {}
  });
  proc.on('error', (e) => stop(worker, e));
  proc.stdin.on('error', (e) => stop(worker, e));
  proc.on('exit', (code) => {
    if (current === worker) current = undefined;
    for (const request of worker.pending.values()) {
      clearTimeout(request.timer);
      request.reject(
        new Error(
          `Local speech worker stopped (${code}): ${stderr}. Install optional voice dependencies for the configured Python.`,
        ),
      );
    }
    worker.pending.clear();
  });
  return worker;
}
export function localTranscribe(args: Record<string, unknown>, signal?: AbortSignal) {
  return new Promise<string>((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('Cancelled'));
    const worker = start(),
      id = crypto.randomUUID();
    const abort = () => stop(worker, new Error('Cancelled'));
    const finish = (error?: Error, result?: string) => {
      signal?.removeEventListener('abort', abort);
      error ? reject(error) : resolve(result || '');
    };
    const timer = setTimeout(
      () =>
        stop(worker, new Error('Local speech transcription timed out. Try a smaller Whisper model.')),
      240000,
    );
    worker.pending.set(id, { resolve: (s) => finish(undefined, s), reject: (e) => finish(e), timer });
    signal?.addEventListener('abort', abort, { once: true });
    worker.proc.stdin.write(JSON.stringify({ id, action: 'transcribe', args }) + '\n');
  });
}
export function stopLocalSpeech() {
  if (current) stop(current);
}
