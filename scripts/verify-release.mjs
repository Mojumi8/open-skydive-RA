/** Static release inspection and checksums. Never executes a Windows artifact. */
import { extractFile, listPackage } from '@electron/asar';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = process.cwd(),
  release = join(root, 'release');
const checks = [];
const packagedSources = [];
function check(ok, label) {
  if (!ok) throw new Error(label);
  checks.push(label);
}
async function hash(path) {
  const h = createHash('sha256');
  for await (const b of createReadStream(path)) h.update(b);
  return h.digest('hex');
}
async function walk(path) {
  const all = [];
  for (const f of await readdir(path, { withFileTypes: true })) {
    const value = join(path, f.name);
    if (f.isDirectory()) all.push(...(await walk(value)));
    else all.push(value);
  }
  return all;
}
for (const platform of ['linux', 'win']) {
  const base = join(release, platform === 'linux' ? 'linux-unpacked' : 'win-unpacked');
  const resources = join(base, 'resources');
  const asar = join(resources, 'app.asar');
  const entries = listPackage(asar).map((v) => v.replaceAll('\\', '/'));
  const meta = JSON.parse(extractFile(asar, 'package.json').toString());
  packagedSources.push({
    platform,
    sourceCommit: meta.raSourceCommit,
    sourceTree: meta.raSourceTree,
    appAsarSha256: await hash(asar),
  });
  check(
    meta.name === 'open-skydive-ra' && meta.productName === 'open-skydive-RA',
    `${platform}: original product identity`,
  );
  check(
    entries.some((v) => v.endsWith('/dist-electron/main.cjs')),
    `${platform}: bundled main process`,
  );
  check(
    entries.some((v) => v.includes('/node_modules/@modelcontextprotocol/sdk/')),
    `${platform}: MCP runtime dependencies`,
  );
  check(
    !entries.some((v) => /(?:^|\/)(?:playwright|@playwright|vitest|\.git|\.venv|\.env)(?:\/|$)/.test(v)),
    `${platform}: no development/test/environment payload`,
  );
  const files = await walk(resources);
  check(
    !files.some((v) => /[/\\](?:__pycache__|\.venv)[/\\]|\.pyc$/.test(v)),
    `${platform}: no Python development caches`,
  );
  for (const path of [
    'examples/circuits/rc-lowpass.cir',
    'examples/hdl/counter.sv',
    'docs/GETTING_STARTED.md',
    'docs/THIRD_PARTY_NOTICES.md',
    'docs/licenses/npm-manifest.json',
    'native/bridge.py',
  ])
    check((await stat(join(resources, path))).isFile(), `${platform}: ${path}`);
  if (platform === 'linux') {
    const helper = join(resources, 'native-bin/linux-x64/ra-native');
    check(
      (await readFile(helper)).subarray(0, 4).equals(Buffer.from([127, 69, 76, 70])),
      'linux: ELF helper',
    );
    check(
      (await hash(helper)) === (await hash(join(root, 'native-bin/linux-x64/ra-native'))),
      'linux: helper matches current build',
    );
    check(
      !files.some((v) => /native-runtime[/\\]windows|native-bin[/\\](?:win32|darwin)/.test(v)),
      'linux: no foreign runtime',
    );
  } else {
    const python = join(resources, 'native-runtime/windows-x64/python.exe');
    check((await readFile(python)).subarray(0, 2).toString() === 'MZ', 'win: PE Python runtime');
    check(!files.some((v) => /native-bin[/\\](?:linux|darwin)/.test(v)), 'win: no foreign helper');
    check(!meta.homepage, 'win: no Linux-only homepage metadata');
    const provenance = JSON.parse(
      await readFile(join(resources, 'native-runtime/windows-x64/RUNTIME_PROVENANCE.json'), 'utf8'),
    );
    check(!!provenance, 'win: embedded-runtime provenance');
  }
}
const names = (await readdir(release)).filter((n) => /\.(?:AppImage|deb|exe|zip)$/.test(n));
for (const ext of ['.AppImage', '.deb', '.exe', '-win.zip'])
  check(
    names.some((n) => n.endsWith(ext)),
    `artifact type ${ext}`,
  );
const artifacts = [];
for (const name of names.sort())
  artifacts.push({
    name,
    bytes: (await stat(join(release, name))).size,
    sha256: await hash(join(release, name)),
  });
const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const sourceDirty = !!execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim();
const report = {
  generatedAt: new Date().toISOString(),
  version: JSON.parse(await readFile('package.json', 'utf8')).version,
  sourceCommit,
  sourceDirty,
  packagedSources,
  buildHost: process.platform + '-' + process.arch,
  checks,
  artifacts,
  scope:
    'Static package checks and hashes; does not execute Windows installers or establish macOS compatibility.',
};
await writeFile(join(release, 'release-manifest.json'), JSON.stringify(report, null, 2));
await writeFile(
  join(release, 'SHA256SUMS'),
  artifacts.map((a) => a.sha256 + '  ' + a.name).join('\n') + '\n',
);
console.log(
  JSON.stringify(
    {
      checks: checks.length,
      artifacts: artifacts.map((a) => ({ name: a.name, bytes: a.bytes })),
      sourceCommit,
      sourceDirty,
    },
    null,
    2,
  ),
);
