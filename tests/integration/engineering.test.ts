import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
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
      expect(result.dataTables[0].rows).toBe(81);
      const csv = await readFile(join(dir, result.dataTables[0].path), 'utf8');
      expect(csv).toContain('1000,-1.44507,');
      const dataProvenance = JSON.parse(
        await readFile(join(dir, result.dataTables[0].path + '.provenance.json'), 'utf8'),
      );
      expect(dataProvenance.kind).toBe('simulator output');
      const provenance = JSON.parse(
        await readFile(join(dir, result.outputDirectory, 'result.provenance.json'), 'utf8'),
      );
      expect(provenance.exitCode).toBe(0);
      expect(provenance.args).toContain('-b');
      expect(provenance.inputSha256).toMatch(/^[a-f0-9]{64}$/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
);
it.skipIf(!enabled)('resolves a nested SPICE input relative to its own include files', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ra-spice-relative-'));
  try {
    await mkdir(join(dir, 'circuit'));
    await writeFile(join(dir, 'circuit', 'parts.inc'), '.subckt resistor a b\nR1 a b 1k\n.ends\n');
    await writeFile(
      join(dir, 'circuit', 'main.cir'),
      '* relative include fixture\n.include parts.inc\nV1 in 0 DC 1\nX1 in 0 resistor\n.op\n.print dc v(in)\n.end\n',
    );
    const result = await runRecipe(new Workspace(dir), 'ngspice', 'circuit/main.cir');
    expect(result.exitCode).toBe(0);
    const log = await readFile(join(dir, result.outputDirectory, 'result.log'), 'utf8');
    expect(log).not.toContain('Could not find include');
    expect(log).toContain('Circuit:');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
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
it.skipIf(!enabled || !process.env.RA_IVERILOG)(
  'compiles an actual SystemVerilog design into a separate artifact',
  async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ra-hdl-'));
    try {
      await copyFile('examples/hdl/counter.sv', join(dir, 'counter.sv'));
      const original = await readFile(join(dir, 'counter.sv'), 'utf8');
      const result = await runRecipe(new Workspace(dir), 'verilog', 'counter.sv');
      expect(result.exitCode).toBe(0);
      const compiled = await readFile(join(dir, result.outputDirectory, 'result.vvp'), 'utf8');
      expect(compiled).toContain('counter');
      expect(compiled.length).toBeGreaterThan(100);
      expect(await readFile(join(dir, 'counter.sv'), 'utf8')).toBe(original);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
);
it.skipIf(!enabled || !process.env.RA_KICAD_SCHEMATIC)(
  'runs actual KiCad ERC and SPICE export without changing the supplied schematic',
  async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ra-schematic-'));
    try {
      await copyFile(process.env.RA_KICAD_SCHEMATIC!, join(dir, 'design.kicad_sch'));
      const original = await readFile(join(dir, 'design.kicad_sch'), 'utf8');
      const workspace = new Workspace(dir);
      const erc = await runRecipe(workspace, 'kicad-erc', 'design.kicad_sch');
      expect([0, 5]).toContain(erc.exitCode);
      const report = JSON.parse(await readFile(join(dir, erc.outputDirectory, 'result.json'), 'utf8'));
      expect(Array.isArray(report.sheets)).toBe(true);
      const exported = await runRecipe(workspace, 'kicad-netlist', 'design.kicad_sch');
      expect(exported.exitCode).toBe(0);
      const netlist = await readFile(join(dir, exported.outputDirectory, 'result.cir'), 'utf8');
      expect(netlist.toLowerCase()).toContain('.end');
      expect(await readFile(join(dir, 'design.kicad_sch'), 'utf8')).toBe(original);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
);
it.skipIf(!enabled)(
  'runs the original numerical RC reference through the reviewed pytest recipe',
  async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ra-pytest-'));
    try {
      await copyFile('examples/computing/test_rc_reference.py', join(dir, 'test_rc.py'));
      const result = await runRecipe(new Workspace(dir), 'pytest', 'test_rc.py');
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('passed');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
);
