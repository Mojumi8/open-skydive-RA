import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createConnection } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { callDesktopBridge, startDesktopBridge } from '../../electron/services/desktop-bridge';
it('authenticates local requests and cleans up its descriptor', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ra-bridge-'));
  const bridge = await startDesktopBridge(dir, async (method, args) => ({ method, args }));
  try {
    expect(await callDesktopBridge(dir, 'status', { a: 1 })).toEqual({
      method: 'status',
      args: { a: 1 },
    });
    const descriptor = JSON.parse(await readFile(join(dir, 'mcp-bridge.json'), 'utf8'));
    const bad = await new Promise<string>((resolve, reject) => {
      const socket = createConnection(descriptor.socket);
      let text = '';
      socket.on('connect', () =>
        socket.write(JSON.stringify({ token: 'invalid', method: 'status', args: {} }) + '\n'),
      );
      socket.on('data', (b) => (text += b.toString()));
      socket.on('end', () => resolve(text));
      socket.on('error', reject);
    });
    expect(JSON.parse(bad).ok).toBe(false);
    expect(JSON.parse(bad).error).toContain('Unauthorized');
  } finally {
    await bridge.close();
    await expect(readFile(join(dir, 'mcp-bridge.json'))).rejects.toThrow();
    await rm(dir, { recursive: true, force: true });
  }
});
