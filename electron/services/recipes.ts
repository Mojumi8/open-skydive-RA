import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative } from 'node:path';
import { recipes } from '../../shared/recipes';
import { softwareExecutable } from '../core/executables';
import { runProcess } from '../core/process';
import { Workspace } from '../core/workspace';
import { parseSpiceTables, spiceTableCsv } from './spice-data';
export async function runRecipe(workspace: Workspace, id: string, input: string, signal?: AbortSignal) {
  const recipe = recipes.find((r) => r.id === id);
  if (!recipe) throw new Error('Unknown research recipe');
  if (!(recipe.extensions as readonly string[]).includes(extname(input).toLowerCase()))
    throw new Error(`Expected ${recipe.extensions.join(', ')}`);
  const path = await workspace.path(input);
  const out = await workspace.path(`runs/${id}-${Date.now()}/result`, true);
  const dir = join(out, '..');
  await mkdir(dir, { recursive: true });
  let command: string, args: string[];
  switch (id) {
    case 'ngspice':
      command = 'ngspice';
      args = ['-b', '-o', `${out}.log`, path];
      break;
    case 'kicad-drc':
      command = 'kicad-cli';
      args = ['pcb', 'drc', '--format', 'json', '--exit-code-violations', '-o', `${out}.json`, path];
      break;
    case 'kicad-erc':
      command = 'kicad-cli';
      args = ['sch', 'erc', '--format', 'json', '--exit-code-violations', '-o', `${out}.json`, path];
      break;
    case 'kicad-netlist':
      command = 'kicad-cli';
      args = ['sch', 'export', 'netlist', '--format', 'spice', '-o', `${out}.cir`, path];
      break;
    case 'notebook':
      command = process.env.RA_JUPYTER || 'jupyter';
      args = [
        'nbconvert',
        '--to',
        'notebook',
        '--execute',
        '--ExecutePreprocessor.timeout=300',
        '--output',
        'executed.ipynb',
        '--output-dir',
        dir,
        path,
      ];
      break;
    case 'pytest':
      command = process.env.RA_RESEARCH_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
      args = ['-m', 'pytest', path, '-q'];
      break;
    case 'verilog':
      command = 'iverilog';
      args = ['-g2012', '-o', `${out}.vvp`, path];
      break;
    default:
      throw new Error('Recipe not implemented');
  }
  const start = Date.now();
  const inputHash = createHash('sha256');
  for await (const chunk of createReadStream(path, { signal })) inputHash.update(chunk);
  const inputSha256 = inputHash.digest('hex');
  const executable = softwareExecutable(command);
  const cwd = dirname(path);
  let result;
  try {
    result = await runProcess(executable, args, { cwd, signal, timeout: 600000 });
  } catch (e) {
    await writeFile(
      `${out}.failure.json`,
      JSON.stringify(
        {
          recipe: id,
          input,
          inputSha256,
          executable,
          args,
          cwd,
          exitCode: null,
          cancelled: signal?.aborted || false,
          error: (e as Error).message,
          errorCode: (e as NodeJS.ErrnoException).code,
          startedAt: new Date(start).toISOString(),
          durationMs: Date.now() - start,
          note: 'The process did not complete. Any simulator-generated partial files are retained, not treated as a successful result.',
        },
        null,
        2,
      ),
    );
    throw e;
  }
  await writeFile(`${out}.stdout.txt`, result.stdout);
  await writeFile(`${out}.stderr.txt`, result.stderr);
  const dataTables: { path: string; columns: string[]; rows: number }[] = [];
  let conversionNote: string | undefined;
  if (id === 'ngspice' && result.code === 0) {
    try {
      if ((await stat(`${out}.log`)).size > 20_000_000)
        throw new Error('Simulator log exceeds 20 MB; retained without automatic CSV conversion.');
      const tables = parseSpiceTables(await readFile(`${out}.log`, 'utf8'));
      for (const [i, table] of tables.entries()) {
        const output = await workspace.write(
          relative(workspace.root, join(dir, `table-${i + 1}.csv`)),
          spiceTableCsv(table),
        );
        await workspace.write(
          output + '.provenance.json',
          JSON.stringify(
            {
              kind: 'simulator output',
              simulator: 'ngspice',
              input,
              inputSha256,
              sourceLog: relative(workspace.root, `${out}.log`),
              firstDataLine: table.firstLine,
              columns: table.columns,
              rows: table.rows.length,
              transformation:
                'Parsed real-valued .print table; numeric values exported without model transcription.',
              createdAt: new Date().toISOString(),
            },
            null,
            2,
          ),
        );
        dataTables.push({ path: output, columns: table.columns, rows: table.rows.length });
      }
      if (!tables.length)
        conversionNote = 'No real-valued .print table found. The original simulator log is retained.';
    } catch (e) {
      conversionNote = (e as Error).message;
    }
  }
  await writeFile(
    `${out}.provenance.json`,
    JSON.stringify(
      {
        recipe: id,
        input,
        command,
        executable,
        cwd,
        inputSha256,
        args,
        exitCode: result.code,
        startedAt: new Date(start).toISOString(),
        durationMs: Date.now() - start,
        source: recipe.source,
        dataTables,
        conversionNote,
      },
      null,
      2,
    ),
  );
  return {
    exitCode: result.code,
    outputDirectory: relative(workspace.root, dir),
    stdout: result.stdout.slice(-16000),
    stderr: result.stderr.slice(-6000),
    dataTables,
    conversionNote,
  };
}
