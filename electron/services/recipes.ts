import { mkdir, writeFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { recipes } from '../../shared/recipes';
import { softwareExecutable } from '../core/executables';
import { runProcess } from '../core/process';
import { Workspace } from '../core/workspace';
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
  const result = await runProcess(softwareExecutable(command), args, {
    cwd: workspace.root,
    signal,
    timeout: 600000,
  });
  await writeFile(`${out}.stdout.txt`, result.stdout);
  await writeFile(`${out}.stderr.txt`, result.stderr);
  await writeFile(
    `${out}.provenance.json`,
    JSON.stringify(
      {
        recipe: id,
        input,
        command,
        args,
        exitCode: result.code,
        startedAt: new Date(start).toISOString(),
        durationMs: Date.now() - start,
        source: recipe.source,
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
  };
}
