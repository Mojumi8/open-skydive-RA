import Papa from 'papaparse';
export type SpiceTable = { columns: string[]; rows: number[][]; firstLine: number };
/** Parse real-valued ngspice .print tables. Unsupported rows fail closed, never silently disappear. */
export function parseSpiceTables(text: string): SpiceTable[] {
  const tables: SpiceTable[] = [];
  let current: SpiceTable | undefined;
  let lastIndex = -1;
  let header: string[] | undefined;
  const number = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
  for (const [lineIndex, line] of text.split(/\r?\n/).entries()) {
    const heading = line.match(/^\s*Index\s+(.+?)\s*$/);
    if (heading) {
      header = heading[1].split(/\s+/);
      continue;
    }
    const record = line.match(/^\s*(\d+)\s+(.+)$/);
    if (!record || !header) continue;
    const index = Number(record[1]);
    const fields = record[2].trim().split(/\s+/);
    if (
      fields.length !== header.length ||
      !fields.every((v) => number.test(v) && Number.isFinite(Number(v)))
    ) {
      throw new Error(
        `Unsupported SPICE table row at line ${lineIndex + 1}; use real-valued .print expressions such as vdb(out), vp(out), v(out) or i(V1). No table was exported.`,
      );
    }
    if (!current || current.columns.join('\0') !== header.join('\0') || index <= lastIndex) {
      current = { columns: [...header], rows: [], firstLine: lineIndex + 1 };
      tables.push(current);
    }
    if (current.rows.length >= 100000)
      throw new Error('SPICE table exceeds 100000 rows; reduce the sweep before importing.');
    current.rows.push(fields.map(Number));
    lastIndex = index;
  }
  return tables.filter((t) => t.rows.length > 0);
}
export function spiceTableCsv(table: SpiceTable) {
  return Papa.unparse({ fields: table.columns, data: table.rows }, { newline: '\n' }) + '\n';
}
