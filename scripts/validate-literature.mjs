/** Optional public-network smoke check; not part of offline tests. */
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
await mkdir('.work', { recursive: true });
await build({
  entryPoints: ['electron/services/literature.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: '.work/literature-live.mjs',
});
const { searchLiterature } = await import('../.work/literature-live.mjs');
const report = {
  date: new Date().toISOString(),
  query: 'low noise amplifier',
  filters: { fromYear: 2024, limit: 2 },
  sources: [],
};
for (const source of ['Crossref', 'arXiv']) {
  const start = Date.now();
  try {
    const papers = await searchLiterature(report.query, source, undefined, report.filters);
    report.sources.push({
      source,
      status: 'ok',
      durationMs: Date.now() - start,
      papers: papers.map(({ id, title, year, doi, url, pdfUrl, venue }) => ({
        id,
        title,
        year,
        doi,
        url,
        pdfUrl,
        venue,
      })),
    });
  } catch (e) {
    report.sources.push({
      source,
      status: 'unavailable',
      error: e.message,
      durationMs: Date.now() - start,
    });
  }
}
await mkdir('docs/validation', { recursive: true });
await writeFile('docs/validation/live-literature.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (report.sources.some((s) => s.status !== 'ok')) process.exitCode = 1;
