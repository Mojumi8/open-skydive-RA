import { lstat, mkdir, readdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import type { Artifact } from '../../shared/types';
export class Workspace {
  constructor(public root: string) {}
  async path(value: string, write = false) {
    if (!this.root) throw new Error('Choose a research workspace in Settings first.');
    if (!value || value.includes('\0')) throw new Error('Invalid workspace path');
    const root = await realpath(this.root);
    const target = resolve(root, value);
    const rel = relative(root, target);
    if (rel.startsWith('..') || isAbsolute(rel))
      throw new Error('Path must stay inside the selected workspace.');
    let part = root;
    for (const segment of rel.split(/[\\/]/).filter(Boolean)) {
      part = join(part, segment);
      try {
        if ((await lstat(part)).isSymbolicLink())
          throw new Error('Symlinks are not followed in the research workspace.');
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
      }
    }
    if (write) await mkdir(dirname(target), { recursive: true });
    return target;
  }
  async read(value: string) {
    const path = await this.path(value);
    const s = await stat(path);
    if (!s.isFile() || s.size > 2_000_000) throw new Error('Select a text file smaller than 2 MB.');
    return readFile(path, 'utf8');
  }
  async write(value: string, content: string) {
    return this.writeArtifact(value, content, 4_000_000);
  }
  async writeBinary(value: string, content: Uint8Array) {
    return this.writeArtifact(value, content, 25_000_000);
  }
  private async writeArtifact(value: string, content: string | Uint8Array, limit: number) {
    if ((typeof content === 'string' ? Buffer.byteLength(content) : content.byteLength) > limit)
      throw new Error(`Artifact exceeds ${limit / 1_000_000} MB`);
    const path = await this.path(value, true);
    for (let attempt = 0; attempt < 5; attempt++) {
      const final =
        attempt === 0
          ? path
          : join(
              dirname(path),
              `${basename(path, extname(path))}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}${extname(path)}`,
            );
      try {
        await writeFile(final, content, { flag: 'wx' });
        return relative(await realpath(this.root), final);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
      }
    }
    throw new Error('Could not create a unique artifact name. Existing files were preserved.');
  }
  async browse(sub = '', offset = 0, limit = 100) {
    const path = await this.path(sub || '.');
    const entries = (await readdir(path, { withFileTypes: true }))
      .filter(
        (e) =>
          !e.name.startsWith('.') &&
          e.name !== 'node_modules' &&
          !e.isSymbolicLink() &&
          (e.isFile() || e.isDirectory()),
      )
      .sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));
    const page = await Promise.all(
      entries.slice(offset, offset + limit).map(async (e) => {
        const info = await stat(join(path, e.name));
        return {
          name: e.name,
          path: join(sub, e.name),
          kind: e.isDirectory() ? 'directory' : 'file',
          size: info.size,
          modified: info.mtimeMs,
        };
      }),
    );
    return {
      path: sub || '.',
      entries: page,
      total: entries.length,
      nextOffset: offset + limit < entries.length ? offset + limit : null,
      note: 'Direct children only. Browse a returned directory path to explore deeper levels; hidden entries, node_modules and symlinks are omitted.',
    };
  }
  async list(sub = '', depth = 0): Promise<Artifact[]> {
    if (!this.root) return [];
    const path = sub ? await this.path(sub) : this.root;
    let entries;
    try {
      entries = await readdir(path, { withFileTypes: true });
    } catch (e) {
      if (['ENOENT', 'EACCES', 'ENOTDIR'].includes((e as NodeJS.ErrnoException).code || '')) return [];
      throw e;
    }
    const out: Artifact[] = [];
    for (const e of entries.slice(0, 300)) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const rel = join(sub, e.name);
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory() && depth < 2) out.push(...(await this.list(rel, depth + 1)));
      if (e.isFile()) {
        const s = await stat(join(path, e.name));
        out.push({ name: e.name, path: rel, size: s.size, modified: s.mtimeMs });
      }
    }
    return out.sort((a, b) => b.modified - a.modified).slice(0, 500);
  }
}
