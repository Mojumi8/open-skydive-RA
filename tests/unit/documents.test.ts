import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { Workspace } from '../../electron/core/workspace';
import { downloadPaper } from '../../electron/services/documents';
vi.mock('../../electron/services/native', () => ({ nativeCall: vi.fn() }));
it('versions repeated PDF downloads with provenance pointing to each actual file', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ra-pdf-download-'));
  const bytes = Buffer.from('%PDF-1.4\nFixture bytes; not a publication.\n%%EOF');
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(bytes, { status: 200 }))),
  );
  try {
    const workspace = new Workspace(dir),
      signal = new AbortController().signal;
    const first = await downloadPaper(
      workspace,
      'https://example.test/paper.pdf',
      'papers/source.pdf',
      signal,
    );
    const second = await downloadPaper(
      workspace,
      'https://example.test/paper.pdf',
      'papers/source.pdf',
      signal,
    );
    expect(first.path).not.toBe(second.path);
    for (const output of [first, second]) {
      expect(await readFile(join(dir, output.path))).toEqual(bytes);
      expect(
        JSON.parse(await readFile(join(dir, output.path + '.provenance.json'), 'utf8')).sourceUrl,
      ).toBe('https://example.test/paper.pdf');
    }
  } finally {
    vi.unstubAllGlobals();
    await rm(dir, { recursive: true, force: true });
  }
});
