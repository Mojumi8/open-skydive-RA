import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
const output = 'docs/licenses/npm';
await mkdir(output, { recursive: true });
const lock = JSON.parse(await readFile('package-lock.json', 'utf8'));
const rows = [];
const texts = new Map();
for (const [key, entry] of Object.entries(lock.packages)) {
  if (!key || !key.includes('node_modules/') || entry.dev) continue;
  const base = join(process.cwd(), key);
  if (!existsSync(join(base, 'package.json'))) continue;
  const meta = JSON.parse(await readFile(join(base, 'package.json'), 'utf8'));
  let found = [];
  for (const dir of [base, join(base, 'licenses'), join('docs/licenses/overrides', meta.name)]) {
    if (!existsSync(dir)) continue;
    for (const file of await readdir(dir, { withFileTypes: true })) {
      if (file.isFile() && /^(licen[cs]e|copying|notice)/i.test(file.name)) {
        const full = join(dir, file.name);
        const bytes = await readFile(full);
        const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
        const target = `${hash}.txt`;
        if (!texts.has(hash)) {
          await writeFile(join(output, target), bytes);
          texts.set(hash, target);
        }
        found.push('npm/' + target);
      }
    }
  }
  rows.push({
    name: meta.name,
    version: meta.version,
    license: meta.license || 'See upstream',
    files: found,
  });
}
await writeFile('docs/licenses/npm-manifest.json', JSON.stringify(rows, null, 2));
await writeFile(
  'docs/THIRD_PARTY_NOTICES.md',
  `# Third-party notices\n\nOriginal application code and generated branding belong to open-skydive-RA. Dependencies retain their own copyright, license and notice text. Component names here identify dependencies; they are not application branding. Electron/Chromium license files shipped with the desktop runtime must also be retained.\n\nThe [NPM component manifest](licenses/npm-manifest.json) indexes the copied original notices under licenses/npm. Native helper and optional runtime notices are indexed separately. Some optional components apply only to a platform/runtime and are not in every release.\n\n| Component | Version | License | Original text |\n|---|---|---|---|\n${rows
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(
      (r) =>
        `| ${r.name} | ${r.version} | ${typeof r.license === 'string' ? r.license : JSON.stringify(r.license)} | ${r.files.map((f) => `[notice](licenses/${f})`).join(', ') || 'See packaged dependency metadata'} |`,
    )
    .join('\n')}\n`,
);
console.log(
  'Collected',
  rows.length,
  'NPM component records and',
  texts.size,
  'unique original notices.',
);
