import { spawn } from 'node:child_process';
import { createServer } from 'vite';
import { build } from 'esbuild';
import electron from 'electron';
await build({
  entryPoints: ['electron/main.ts'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  outfile: 'dist-electron/main.cjs',
  external: ['electron', 'playwright', '@modelcontextprotocol/sdk/*'],
  sourcemap: true,
});
await build({
  entryPoints: ['electron/preload.ts'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  outfile: 'dist-electron/preload.cjs',
  external: ['electron'],
});
const server = await createServer();
await server.listen();
const proc = spawn(electron, ['.'], {
  stdio: 'inherit',
  env: { ...process.env, RA_DEV_URL: 'http://127.0.0.1:5173', ELECTRON_RUN_AS_NODE: '' },
});
const close = async () => {
  proc.kill();
  await server.close();
  process.exit();
};
process.on('SIGINT', close);
process.on('SIGTERM', close);
proc.on('exit', close);
