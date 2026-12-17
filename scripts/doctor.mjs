import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
console.log('open-skydive-RA · system diagnostics');
console.log('Platform:', process.platform, process.arch, 'Node:', process.version);
console.log('Desktop session:', process.env.XDG_SESSION_TYPE || 'native');
for (const name of ['codex', 'claude', 'ngspice', 'kicad-cli', 'jupyter', 'iverilog']) {
  const result = spawnSync(process.platform === 'win32' ? 'where' : 'which', [name], {
    encoding: 'utf8',
  });
  console.log(name + ':', result.status === 0 ? result.stdout.trim() : 'not found (optional)');
}
const local = join(
  'native',
  '.venv',
  process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
);
console.log('Native venv:', existsSync(local) ? local : 'run npm run native:setup');
