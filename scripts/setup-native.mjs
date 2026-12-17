import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
const python = process.env.RA_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const envPath = join('native', '.venv');
const local = join(envPath, process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: false });
  if (r.status !== 0) process.exit(r.status || 1);
}
if (!existsSync(local)) run(python, ['-m', 'venv', '--copies', envPath]);
run(local, [
  '-m',
  'pip',
  'install',
  '-r',
  process.argv.includes('--voice') ? 'native/requirements-voice.txt' : 'native/requirements.txt',
]);
console.log('Native helper ready. Optional local speech: npm run native:setup -- --voice');
