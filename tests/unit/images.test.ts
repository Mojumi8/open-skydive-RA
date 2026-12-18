import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { Workspace } from '../../electron/core/workspace';
import { generateImage } from '../../electron/services/images';
it('accepts a standard base64 image, detects its real format and records provenance', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ra-image-'));
  const bytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
  const mock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ data: [{ b64_json: bytes.toString('base64') }] }),
  });
  vi.stubGlobal('fetch', mock);
  try {
    const result = await generateImage(
      new Workspace(dir),
      {
        id: 'img',
        name: 'Image test',
        kind: 'openai',
        baseUrl: 'http://localhost/v1',
        model: 'chat',
        vision: false,
      },
      { prompt: 'Concept only', model: 'gpt-image-test', path: 'figures/concept.jpg' },
      new AbortController().signal,
    );
    expect(result.path).toBe(join('figures', 'concept.png'));
    expect(await readFile(join(dir, result.path))).toEqual(bytes);
    expect(
      JSON.parse(await readFile(join(dir, result.path + '.provenance.json'), 'utf8')).kind,
    ).toContain('conceptual');
    expect(JSON.parse(mock.mock.calls[0][1].body)).not.toHaveProperty('response_format');
    const second = await generateImage(
      new Workspace(dir),
      {
        id: 'img',
        name: 'Image test',
        kind: 'openai',
        baseUrl: 'http://localhost/v1',
        model: 'chat',
        vision: false,
      },
      { prompt: 'Second concept', model: 'gpt-image-test', path: 'figures/concept.jpg' },
      new AbortController().signal,
    );
    expect(second.path).not.toBe(result.path);
    expect(await readFile(join(dir, result.path))).toEqual(bytes);
    expect(await readFile(join(dir, second.path))).toEqual(bytes);
    expect(JSON.parse(await readFile(join(dir, second.path + '.provenance.json'), 'utf8')).prompt).toBe(
      'Second concept',
    );
  } finally {
    vi.unstubAllGlobals();
    await rm(dir, { recursive: true, force: true });
  }
});
