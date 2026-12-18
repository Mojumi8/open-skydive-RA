import { randomBytes, timingSafeEqual } from 'node:crypto';
import { chmod, readFile, rm, writeFile } from 'node:fs/promises';
import { createConnection, createServer, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
type Descriptor = { socket: string; token: string };
// Darwin sockaddr_un is limited to 104 bytes; its default temporary directory
// can consume most of that. Keep the authenticated socket address below 100.
export function desktopBridgeAddress(
  id: string,
  platform: NodeJS.Platform = process.platform,
  temporaryDirectory = tmpdir(),
) {
  if (platform === 'win32') return `\\\\.\\pipe\\open-skydive-ra-${id}`;
  const name = `open-skydive-ra-${id}.sock`;
  const candidate = join(temporaryDirectory, name);
  return Buffer.byteLength(candidate) < 100 ? candidate : join('/tmp', name);
}

export async function startDesktopBridge(
  dir: string,
  handler: (method: string, args: unknown, signal: AbortSignal) => Promise<unknown>,
) {
  const token = randomBytes(32).toString('hex');
  const id = crypto.randomUUID();
  const path = desktopBridgeAddress(id);
  const descriptor = join(dir, 'mcp-bridge.json');
  const clients = new Set<Socket>();
  const server = createServer((socket) => {
    clients.add(socket);
    const controller = new AbortController();
    let text = '',
      received = false;
    socket.setEncoding('utf8');
    socket.on('data', async (chunk) => {
      if (received) return;
      text += chunk;
      if (text.length > 1_000_000) {
        socket.destroy();
        return;
      }
      if (!text.includes('\n')) return;
      received = true;
      try {
        const request = JSON.parse(text.split('\n')[0]);
        const supplied = Buffer.from(String(request.token || ''));
        const expected = Buffer.from(token);
        if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected))
          throw new Error('Unauthorized desktop bridge client');
        const result = await handler(String(request.method), request.args, controller.signal);
        if (!socket.destroyed) socket.end(JSON.stringify({ ok: true, result }) + '\n');
      } catch (e) {
        if (!socket.destroyed)
          socket.end(JSON.stringify({ ok: false, error: (e as Error).message }) + '\n');
      }
    });
    socket.on('close', () => {
      clients.delete(socket);
      controller.abort();
    });
    socket.on('error', () => {});
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(path, () => resolve());
  });
  if (process.platform !== 'win32') await chmod(path, 0o600);
  await writeFile(descriptor, JSON.stringify({ socket: path, token }), { mode: 0o600 });
  return {
    async close() {
      for (const client of clients) client.destroy();
      server.close();
      await rm(descriptor, { force: true });
      if (process.platform !== 'win32') await rm(path, { force: true });
    },
  };
}
export async function callDesktopBridge(
  dir: string,
  method: string,
  args: unknown,
  signal?: AbortSignal,
) {
  let descriptor: Descriptor;
  try {
    descriptor = JSON.parse(await readFile(join(dir, 'mcp-bridge.json'), 'utf8'));
  } catch {
    throw new Error('Open the open-skydive-RA desktop app before connecting this tool.');
  }
  return new Promise<unknown>((resolve, reject) => {
    const socket = createConnection(descriptor.socket);
    let text = '',
      settled = false;
    const timer = setTimeout(
      () =>
        finish(
          new Error('Desktop request timed out. Check whether an action is waiting for local review.'),
        ),
      600000,
    );
    const cancel = () => finish(new Error('Cancelled'));
    const finish = (error?: Error, result?: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      socket.destroy();
      error ? reject(error) : resolve(result);
    };
    signal?.addEventListener('abort', cancel, { once: true });
    socket.setEncoding('utf8');
    socket.on('connect', () => {
      if (signal?.aborted) return cancel();
      socket.write(JSON.stringify({ ...descriptor, method, args }) + '\n');
    });
    socket.on('error', (e) => finish(e));
    socket.on('data', (chunk) => {
      text += chunk;
      if (text.length > 40_000_000) return finish(new Error('Desktop response exceeded its limit.'));
      if (text.includes('\n')) {
        try {
          const response = JSON.parse(text.split('\n')[0]);
          response.ok ? finish(undefined, response.result) : finish(new Error(response.error));
        } catch (e) {
          finish(e as Error);
        }
      }
    });
    socket.on('end', () => {
      if (!settled) finish(new Error('Desktop connection closed without a result.'));
    });
  });
}
