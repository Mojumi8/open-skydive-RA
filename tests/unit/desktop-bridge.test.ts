import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createConnection } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import {
  callDesktopBridge,
  desktopBridgeAddress,
  startDesktopBridge,
} from '../../electron/services/desktop-bridge';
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

it('keeps Unix socket addresses within the Darwin byte limit for long temporary paths', () => {
  const id = 'ced37396-9f5a-42e2-b913-c6d33f6a6838';
  const longTemp = '/var/folders/q5/xlpmsm3s0x30clpb_kxky0lr0000gn/T';
  const address = desktopBridgeAddress(id, 'darwin', longTemp);
  expect(Buffer.byteLength(address)).toBeLessThan(100);
  expect(address).toBe(join('/tmp', `open-skydive-ra-${id}.sock`));
  const unicode = desktopBridgeAddress(id, 'darwin', '/tmp/' + '测'.repeat(30));
  expect(Buffer.byteLength(unicode)).toBeLessThan(100);
  expect(desktopBridgeAddress(id, 'linux', '/tmp')).toBe(address);
});
