import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const platform =
  process.argv[2] || { win32: 'win', darwin: 'mac' }[process.platform] || process.platform;
const arch = process.env.RA_PACKAGE_ARCH || process.arch;
const nativePlatform = { linux: 'linux', win: 'win32', mac: 'darwin' }[platform];
if (!nativePlatform || !['x64', 'arm64'].includes(arch))
  throw new Error('Supported packaging targets: linux/win/mac, x64/arm64.');
const helper = join(
  root,
  'native-bin',
  `${nativePlatform}-${arch}`,
  platform === 'win' ? 'ra-native.exe' : 'ra-native',
);
const embeddedWindows =
  platform === 'win' &&
  arch === 'x64' &&
  existsSync(join(root, 'native-runtime/windows-x64/python.exe'));
if (!existsSync(helper) && !embeddedWindows)
  throw new Error(
    'Build the native helper on the target OS first (npm run native:setup && npm run native:build). For Windows x64 cross-builds, assemble scripts/build-windows-runtime.py.',
  );
const targets = {
  linux: ['--linux', 'dir', 'AppImage', 'deb'],
  win: ['--win', 'nsis', 'zip'],
  mac: ['--mac', 'dmg', 'zip'],
};
const args = [
  join(root, 'node_modules/electron-builder/cli.js'),
  ...targets[platform],
  `--${arch}`,
  '--publish',
  'never',
];
try {
  const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
  const dirty = !!execFileSync('git', ['status', '--porcelain'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
  args.push(
    `--config.extraMetadata.raSourceCommit=${sourceCommit}`,
    `--config.extraMetadata.raSourceTree=${dirty ? 'dirty' : 'clean'}`,
  );
} catch {
  // Source archives can be built without Git; never invent a source revision.
  args.push('--config.extraMetadata.raSourceTree=unversioned');
}
// No public project website has been assigned. Debian requires URL metadata;
// point only its Linux metadata at the documentation actually bundled there.
if (platform === 'linux')
  args.push(
    '--config.extraMetadata.homepage=file:///opt/open-skydive-RA/resources/docs/GETTING_STARTED.md',
  );
if (platform === 'win' && process.platform === 'linux')
  args.unshift('--require', join(root, 'scripts/nsis-linux.cjs'));
const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit', shell: false });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
