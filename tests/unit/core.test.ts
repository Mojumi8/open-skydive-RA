import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { endpoint, publicUrl } from '../../electron/core/network';
import { complete, parseDecision } from '../../electron/core/providers';
import { requiresReview, toolArgs } from '../../electron/core/tools';
import { Workspace } from '../../electron/core/workspace';
import { toBibtex } from '../../electron/services/literature';
import { plotCsv } from '../../electron/services/plot';
let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ra-unit-'));
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await rm(dir, { recursive: true, force: true });
});
describe('workspace isolation and reproducibility', () => {
  it('rejects traversal and symlinks for reads and writes', async () => {
    const w = new Workspace(dir);
    await expect(w.read('../secret')).rejects.toThrow('inside');
    await expect(w.write('../outside', 'oops')).rejects.toThrow('inside');
    await mkdir(join(dir, 'outside'));
    await writeFile(join(dir, 'outside', 'key'), 'sensitive');
    await symlink(
      join(dir, 'outside'),
      join(dir, 'link'),
      process.platform === 'win32' ? 'junction' : 'dir',
    );
    await expect(w.read('link/key')).rejects.toThrow('Symlinks');
    await expect(w.write('link/new', 'oops')).rejects.toThrow('Symlinks');
  });
  it('versions existing artifacts instead of overwriting', async () => {
    const w = new Workspace(dir);
    const a = await w.write('notes/result.md', 'first');
    const b = await w.write('notes/result.md', 'second');
    expect(a).not.toBe(b);
    expect(await w.read(a)).toBe('first');
    expect(await w.read(b)).toBe('second');
  });
  it('versions concurrent binary outputs and preserves their exact bytes', async () => {
    const w = new Workspace(dir),
      first = Buffer.from([0, 255, 10]),
      second = Buffer.from([2, 0, 250]);
    const [a, b] = await Promise.all([
      w.writeBinary('figures/data.bin', first),
      w.writeBinary('figures/data.bin', second),
    ]);
    expect(a).not.toBe(b);
    expect(await readFile(join(dir, a))).toEqual(first);
    expect(await readFile(join(dir, b))).toEqual(second);
  });
  it('keeps returned artifact paths inside a selected symlink root and tolerates a vanished folder', async () => {
    const alias = join(dir, 'root-alias');
    await symlink(dir, alias, process.platform === 'win32' ? 'junction' : 'dir');
    const workspace = new Workspace(alias);
    const output = await workspace.write('notes/result.md', 'Canonical root.');
    expect(output.replaceAll('\\', '/')).toBe('notes/result.md');
    expect(await workspace.read(output)).toBe('Canonical root.');
    await writeFile(join(dir, 'replaced-folder'), 'not a directory');
    expect(await new Workspace(join(dir, 'replaced-folder')).list()).toEqual([]);
  });
  it('plots numeric columns, rejects missing data and records dropped rows', async () => {
    const w = new Workspace(dir);
    await w.write('data.csv', 'time_s,voltage_v\n0,1\n1,2\n2,3\n3,invalid\n4,\n');
    const result = await plotCsv(w, {
      path: 'data.csv',
      x: 'time_s',
      y: 'voltage_v',
      title: '<script>Voltage</script>',
      xLabel: 'Time (s)',
    });
    expect(result.points).toBe(3);
    expect(result.dropped).toBe(2);
    const svg = await w.read(result.path);
    expect(svg).toContain('&lt;script&gt;');
    expect(svg).toContain('Time (s)');
    expect(JSON.parse(await w.read(result.path + '.provenance.json')).validRows).toBe(3);
    await expect(
      plotCsv(w, { path: 'data.csv', x: 'missing', y: 'voltage_v', title: 'x' }),
    ).rejects.toThrow('column');
  });
  it('uses logarithmic spacing for positive frequency data and rejects nonpositive values', async () => {
    const w = new Workspace(dir);
    await w.write('ac.csv', 'hz,gain\n10,1\n100,2\n1000,3\n');
    const args = { path: 'ac.csv', x: 'hz', y: 'gain', title: 'AC response', xScale: 'log10' as const };
    const plot = await plotCsv(w, args);
    expect(await w.read(plot.path)).toContain('points="100,490 500,300 900,110"');
    await w.write('zero.csv', 'hz,gain\n0,1\n100,2\n');
    await expect(plotCsv(w, { ...args, path: 'zero.csv' })).rejects.toThrow('positive');
  });
});
describe('action contracts', () => {
  it('rejects malformed or unknown tools without executing anything', () => {
    expect(() =>
      parseDecision('{"message":"oops","action":{"tool":"shell","args":{"cmd":"rm"}},"done":false}'),
    ).toThrow('No action');
    expect(() => parseDecision('hello')).toThrow();
    expect(() => toolArgs.desktop_click.parse({ x: -1, y: 1 })).toThrow();
    expect(() => toolArgs.browser_click.parse({ x: 1280, y: 1 })).toThrow();
  });
  it('parses fenced JSON and requires review for mutations', () => {
    expect(parseDecision('```json\n{"message":"hello","action":null,"done":true}\n```').done).toBe(true);
    for (const name of [
      'write_file',
      'run_recipe',
      'desktop_click',
      'desktop_type',
      'browser_click',
      'image_generate',
      'watch_file',
    ])
      expect(requiresReview(name)).toBe(true);
    expect(requiresReview('literature_search')).toBe(false);
  });
  it('preserves base prefixes and rejects credential-bearing URLs', () => {
    expect(endpoint('http://localhost:8000/v1/', 'chat/completions')).toBe(
      'http://localhost:8000/v1/chat/completions',
    );
    expect(() => publicUrl('file:///etc/passwd')).toThrow();
    expect(() => endpoint('https://user:secret@host/v1', 'x')).toThrow();
  });
  it('escapes BibTeX special characters and retains source provenance', () => {
    const bib = toBibtex([
      {
        id: 'x',
        title: 'A & B {test}',
        authors: ['A_B'],
        year: 2026,
        url: 'https://doi.org/10.1/test',
        doi: '10.1/test',
        source: 'Crossref',
      },
    ]);
    expect(bib).toContain('A \\& B \\{test\\}');
    expect(bib).toContain('10.1/test');
    expect(bib).toContain('Metadata retrieved from Crossref');
  });
});
describe('provider protocols', () => {
  it('sends images only when vision is explicitly enabled', async () => {
    const mock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'READY' } }] }),
    });
    vi.stubGlobal('fetch', mock);
    const p = {
      id: 'x',
      name: 'x',
      kind: 'openai' as const,
      baseUrl: 'http://localhost:8000/v1',
      model: 'test',
      vision: false,
      apiKey: 'secret',
    };
    const frame = {
      dataUrl: 'data:image/png;base64,AAAA',
      width: 10,
      height: 10,
      source: 'desktop' as const,
      capturedAt: 1,
    };
    await complete(p, 'system', 'prompt', frame);
    let body = JSON.parse(mock.mock.calls[0][1].body);
    expect(body.messages[1].content).toBe('prompt');
    await complete({ ...p, vision: true }, 'system', 'prompt', frame);
    body = JSON.parse(mock.mock.calls[1][1].body);
    expect(body.messages[1].content[1].image_url.url).toBe(frame.dataUrl);
    expect(JSON.stringify(body)).not.toContain('secret');
  });
  it('uses the Anthropic message schema and handles explicit API failures', async () => {
    const mock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ content: [{ type: 'text', text: 'READY' }] }),
      })
      .mockResolvedValueOnce({ ok: false, status: 401, text: async () => 'invalid credentials' });
    vi.stubGlobal('fetch', mock);
    const p = {
      id: 'x',
      name: 'x',
      kind: 'anthropic' as const,
      baseUrl: 'http://localhost/v1',
      model: 'test',
      vision: false,
    };
    expect(await complete(p, 'sys', 'hi')).toBe('READY');
    expect(JSON.parse(mock.mock.calls[0][1].body).system).toBe('sys');
    await expect(complete(p, 'sys', 'hi')).rejects.toThrow('401');
  });
});
it('starts with an empty file list when the remembered workspace was removed', async () => {
  const root = join(dir, 'removed');
  const w = new Workspace(root);
  expect(await w.list()).toEqual([]);
});
it('browses deep project directories with explicit pagination', async () => {
  const w = new Workspace(dir);
  await mkdir(join(dir, 'src/module/deep'), { recursive: true });
  await writeFile(join(dir, 'src/module/deep/circuit.py'), '# circuit model');
  await writeFile(join(dir, 'a.txt'), 'a');
  await writeFile(join(dir, 'b.txt'), 'b');
  const first = await w.browse('', 0, 1);
  expect(first.entries[0].kind).toBe('directory');
  expect(first.nextOffset).toBe(1);
  const second = await w.browse('', first.nextOffset!, 1);
  expect(second.entries[0].path).not.toBe(first.entries[0].path);
  const nested = await w.browse('src/module/deep');
  expect(nested.entries[0].path).toBe(join('src/module/deep', 'circuit.py'));
  await expect(w.browse('../outside')).rejects.toThrow('inside');
});
