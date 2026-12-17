import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { Workspace } from '../../electron/core/workspace';
import { runRecipe } from '../../electron/services/recipes';
const enabled = process.env.RA_RUN_ENGINEERING === '1';
it.skipIf(!enabled)(
  'runs the RC netlist through a real ngspice process and retains provenance',
  async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ra-spice-'));
    try {
      await copyFile('examples/circuits/rc-lowpass.cir', join(dir, 'rc.cir'));
      const result = await runRecipe(new Workspace(dir), 'ngspice', 'rc.cir');
      expect(result.exitCode).toBe(0);
      const log = await readFile(join(dir, result.outputDirectory, 'result.log'), 'utf8');
      expect(log).toContain('No. of Data Rows : 81');
      const rows = log
        .split('\n')
        .map((line) => line.match(/^\d+\s+([\d.eE+-]+)\s+([\d.eE+-]+)\s+([\d.eE+-]+)/))
        .filter(Boolean)
        .map((m) => ({ f: Number(m![1]), gain: Number(m![2]) }));
      const row = rows.find((p) => Math.abs(p.f - 1000) < 1);
      expect(row?.gain).toBeCloseTo(-1.44507, 3);
      const provenance = JSON.parse(
        await readFile(join(dir, result.outputDirectory, 'result.provenance.json'), 'utf8'),
      );
      expect(provenance.exitCode).toBe(0);
      expect(provenance.args).toContain('-b');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
);
it.skipIf(!enabled)(
  'executes a Jupyter notebook into a separate result without modifying its input',
  async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ra-notebook-'));
    try {
      const notebook = {
        cells: [
          {
            cell_type: 'code',
            execution_count: null,
            metadata: {},
            outputs: [],
            source: ['import math\n', 'cutoff = 1/(2*math.pi*1000*100e-9)\n', 'print(round(cutoff, 3))'],
          },
        ],
        metadata: { kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' } },
        nbformat: 4,
        nbformat_minor: 5,
      };
      const original = JSON.stringify(notebook);
      await writeFile(join(dir, 'rc.ipynb'), original);
      const result = await runRecipe(new Workspace(dir), 'notebook', 'rc.ipynb');
      expect(result.exitCode).toBe(0);
      expect(await readFile(join(dir, 'rc.ipynb'), 'utf8')).toBe(original);
      const output = JSON.parse(
        await readFile(join(dir, result.outputDirectory, 'executed.ipynb'), 'utf8'),
      );
      expect(JSON.stringify(output.cells[0].outputs)).toContain('1591.549');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
);
it.skipIf(!enabled || !process.env.RA_KICAD_BOARD)(
  'runs a real KiCad board check and retains its actual violation report',
  async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ra-kicad-'));
    try {
      await copyFile(process.env.RA_KICAD_BOARD!, join(dir, 'design.kicad_pcb'));
      const result = await runRecipe(new Workspace(dir), 'kicad-drc', 'design.kicad_pcb');
      expect([0, 5]).toContain(result.exitCode);
      const report = JSON.parse(
        await readFile(join(dir, result.outputDirectory, 'result.json'), 'utf8'),
      );
      expect(Array.isArray(report.violations)).toBe(true);
      expect(Array.isArray(report.unconnected_items)).toBe(true);
      const provenance = JSON.parse(
        await readFile(join(dir, result.outputDirectory, 'result.provenance.json'), 'utf8'),
      );
      expect(provenance.exitCode).toBe(result.exitCode);
      expect(provenance.recipe).toBe('kicad-drc');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
);
