import { createHash } from 'node:crypto';
import Papa from 'papaparse';
import { Workspace } from '../core/workspace';
function escape(s: string) {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!,
  );
}
export async function plotCsv(
  workspace: Workspace,
  args: {
    path: string;
    x: string;
    y: string;
    title: string;
    xLabel?: string;
    yLabel?: string;
    xScale?: 'linear' | 'log10';
    yScale?: 'linear' | 'log10';
  },
) {
  const text = await workspace.read(args.path);
  const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });
  if (parsed.errors.some((e) => e.type === 'Quotes'))
    throw new Error('CSV contains malformed quoted fields.');
  if (!parsed.meta.fields?.includes(args.x) || !parsed.meta.fields?.includes(args.y))
    throw new Error(`Choose column names from ${parsed.meta.fields?.join(', ')}`);
  const points = parsed.data
    .map((row) => [row[args.x]?.trim(), row[args.y]?.trim()])
    .filter(([x, y]) => x !== '' && y !== '')
    .map(([x, y]) => [Number(x), Number(y)])
    .filter((p) => p.every(Number.isFinite));
  if (points.length < 2) throw new Error('Need at least two valid numeric data points.');
  if (points.length > 10000) throw new Error('Limit CSV plots to 10000 points.');
  if (args.xScale === 'log10' && points.some((p) => p[0] <= 0))
    throw new Error('Logarithmic X axes require positive values.');
  if (args.yScale === 'log10' && points.some((p) => p[1] <= 0))
    throw new Error('Logarithmic Y axes require positive values.');
  const tx = (x: number) => (args.xScale === 'log10' ? Math.log10(x) : x);
  const ty = (y: number) => (args.yScale === 'log10' ? Math.log10(y) : y);
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const xmin = Math.min(...xs),
    xmax = Math.max(...xs),
    ymin = Math.min(...ys),
    ymax = Math.max(...ys);
  const sx = (x: number) => 100 + ((tx(x) - tx(xmin)) / (tx(xmax) - tx(xmin) || 1)) * 800,
    sy = (y: number) => 490 - ((ty(y) - ty(ymin)) / (ty(ymax) - ty(ymin) || 1)) * 380;
  const ticks = Array.from({ length: 6 }, (_, i) => {
    const a = i / 5;
    const xTick =
      args.xScale === 'log10' ? 10 ** (tx(xmin) + a * (tx(xmax) - tx(xmin))) : xmin + a * (xmax - xmin);
    const yTick =
      args.yScale === 'log10' ? 10 ** (ty(ymin) + a * (ty(ymax) - ty(ymin))) : ymin + a * (ymax - ymin);
    return `<line x1="100" x2="900" y1="${490 - a * 380}" y2="${490 - a * 380}" stroke="#e5e7eb"/><text x="85" y="${495 - a * 380}" text-anchor="end">${yTick.toPrecision(3)}</text><text x="${100 + a * 800}" y="520" text-anchor="middle">${xTick.toPrecision(3)}</text>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="600" viewBox="0 0 1000 600"><rect width="1000" height="600" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#162f2d"><text x="500" y="48" text-anchor="middle" font-size="24">${escape(args.title)}</text>${ticks}<path d="M100 110V490H900" fill="none" stroke="#162f2d"/><polyline points="${points.map(([x, y]) => `${sx(x)},${sy(y)}`).join(' ')}" fill="none" stroke="#19796d" stroke-width="2.5"/><text x="500" y="560" text-anchor="middle" font-size="17">${escape(args.xLabel || args.x)}</text><text transform="translate(26 300) rotate(-90)" text-anchor="middle" font-size="17">${escape(args.yLabel || args.y)}</text><text x="900" y="585" text-anchor="end" font-size="11" fill="#64748b">${points.length} data rows · source: ${escape(args.path)}</text></g></svg>`;
  const path = await workspace.write(`figures/plot-${Date.now()}.svg`, svg);
  await workspace.write(
    `${path}.provenance.json`,
    JSON.stringify(
      {
        createdAt: new Date().toISOString(),
        source: args.path,
        sourceSha256: createHash('sha256').update(text).digest('hex'),
        columns: [args.x, args.y],
        validRows: points.length,
        droppedRows: parsed.data.length - points.length,
        options: args,
      },
      null,
      2,
    ),
  );
  return { path, points: points.length, dropped: parsed.data.length - points.length };
}
