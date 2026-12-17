import { expect, it } from 'vitest';
import { parseSpiceTables, spiceTableCsv } from '../../electron/services/spice-data';
it('joins repeated print headers without duplicating pages and preserves real numeric values', () => {
  const [table] = parseSpiceTables(
    'AC analysis\nIndex frequency vdb(out) vp(out)\n----\n0 1.000e1 -1.7e-4 -6e-3\n1 1.0e2 -0.0171 -0.0627\nIndex frequency vdb(out) vp(out)\n2 1.0e3 -1.44507 -0.560982\n',
  );
  expect(table.columns).toEqual(['frequency', 'vdb(out)', 'vp(out)']);
  expect(table.rows).toHaveLength(3);
  expect(table.rows[2]).toEqual([1000, -1.44507, -0.560982]);
  expect(spiceTableCsv(table)).toContain('1000,-1.44507,-0.560982');
});
it('separates new analyses and column sets', () => {
  const tables = parseSpiceTables(
    'Index time v(out)\n0 0 0\n1 1 1\nIndex time v(out)\n0 0 2\n1 1 3\nIndex frequency vdb(out)\n0 10 -1\n',
  );
  expect(tables.map((t) => t.rows.length)).toEqual([2, 2, 1]);
});
it('rejects complex, malformed or nonfinite rows instead of losing measurements', () => {
  for (const row of ['0 1 2,3', '0 1 NaN', '0 1 2 extra'])
    expect(() => parseSpiceTables('Index time v(out)\n' + row)).toThrow('No table was exported');
});
it('retains a failure record when the simulator cannot be started', async () => {
  const { mkdtemp, readFile, rm, writeFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { runRecipe } = await import('../../electron/services/recipes');
  const { Workspace } = await import('../../electron/core/workspace');
  const dir = await mkdtemp(join(tmpdir(), 'ra-recipe-failure-'));
  const previous = process.env.RA_NGSPICE;
  try {
    await writeFile(join(dir, 'source.cir'), '* start failure fixture\n.end\n');
    process.env.RA_NGSPICE = join(dir, 'missing-simulator');
    const w = new Workspace(dir);
    await expect(runRecipe(w, 'ngspice', 'source.cir')).rejects.toThrow();
    const failure = (await w.list()).find((f) => f.path.endsWith('.failure.json'));
    expect(failure).toBeDefined();
    const report = JSON.parse(await readFile(join(dir, failure!.path), 'utf8'));
    expect(report.exitCode).toBe(null);
    expect(report.errorCode).toBe('ENOENT');
    expect(report.inputSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(await readFile(join(dir, 'source.cir'), 'utf8')).toBe('* start failure fixture\n.end\n');
  } finally {
    previous === undefined ? delete process.env.RA_NGSPICE : (process.env.RA_NGSPICE = previous);
    await rm(dir, { recursive: true, force: true });
  }
});
