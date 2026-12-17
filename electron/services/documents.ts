import { stat, writeFile } from 'node:fs/promises';
import { publicUrl } from '../core/network';
import { Workspace } from '../core/workspace';
import { nativeCall } from './native';
export async function readDocument(
  workspace: Workspace,
  path: string,
  startPage = 1,
  endPage = 10,
  signal?: AbortSignal,
) {
  if (!path.toLowerCase().endsWith('.pdf')) return { path, text: await workspace.read(path) };
  const absolute = await workspace.path(path);
  const info = await stat(absolute);
  if (info.size > 25_000_000) throw new Error('PDF exceeds 25 MB.');
  return nativeCall('read_pdf', { path: absolute, startPage, endPage }, signal);
}
export async function downloadPaper(
  workspace: Workspace,
  url: string,
  path: string,
  signal: AbortSignal,
) {
  const target = await workspace.path(path, true);
  if (!path.toLowerCase().endsWith('.pdf')) throw new Error('Choose a .pdf output name.');
  const response = await fetch(publicUrl(url), {
    signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
    headers: { 'User-Agent': 'open-skydive-RA/0.1.0 research document retrieval' },
  });
  if (!response.ok) throw new Error(`Document download ${response.status}`);
  if (!response.body) throw new Error('Empty document response.');
  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of response.body) {
    total += chunk.byteLength;
    if (total > 25_000_000) throw new Error('PDF exceeds 25 MB.');
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  if (bytes.subarray(0, 1024).indexOf('%PDF-') < 0)
    throw new Error(
      'The URL did not return a PDF. Open the publication page to locate an accessible full-text link.',
    );
  await writeFile(target, bytes, { flag: 'wx' });
  await workspace.write(
    `${path}.provenance.json`,
    JSON.stringify(
      {
        sourceUrl: url,
        finalUrl: response.url,
        retrievedAt: new Date().toISOString(),
        bytes: total,
        kind: 'retrieved PDF',
      },
      null,
      2,
    ),
  );
  return { path, bytes: total, sourceUrl: url };
}
