import { chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { complete } from '../../electron/core/providers';
it('passes Codex prompts through stdin with a read-only proposal invocation', async () => {
  if (process.platform === 'win32') return;
  const dir = await mkdtemp(join(tmpdir(), 'ra-cli-'));
  try {
    const executable = join(dir, 'codex-mock');
    const captured = join(dir, 'captured.json');
    await writeFile(
      executable,
      `#!${process.execPath}\nconst fs=require('fs');let prompt='';process.stdin.on('data',b=>prompt+=b);process.stdin.on('end',()=>{const a=process.argv.slice(2);fs.writeFileSync(${JSON.stringify(captured)},JSON.stringify({args:a,prompt,cwd:process.cwd()}));fs.writeFileSync(a[a.indexOf('--output-last-message')+1],JSON.stringify({message:'Mock proposal only.',action:null,done:true}));});`,
    );
    await chmod(executable, 0o755);
    const result = await complete(
      {
        id: 'test',
        name: 'Codex test',
        kind: 'codex-cli',
        baseUrl: '',
        model: '',
        vision: false,
        cliPath: executable,
      },
      'system boundary',
      '$(echo secret)',
    );
    expect(result).toContain('Mock proposal only');
    const data = JSON.parse(await readFile(captured, 'utf8'));
    expect(data.args).toContain('read-only');
    expect(data.args).toContain('--ignore-user-config');
    expect(data.args.join(' ')).not.toContain('bypass');
    expect(data.prompt).toContain('$(echo secret)');
    expect(data.cwd).not.toBe(process.cwd());
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
it('keeps Claude external tools and MCP disabled for proposal generation', async () => {
  if (process.platform === 'win32') return;
  const dir = await mkdtemp(join(tmpdir(), 'ra-claude-'));
  try {
    const executable = join(dir, 'claude-mock'),
      captured = join(dir, 'args.json');
    await writeFile(
      executable,
      `#!${process.execPath}\nconst fs=require('fs');fs.writeFileSync(${JSON.stringify(captured)},JSON.stringify(process.argv.slice(2)));process.stdin.resume();process.stdin.on('end',()=>console.log(JSON.stringify({result:'Mock answer',is_error:false})));`,
    );
    await chmod(executable, 0o755);
    expect(
      await complete(
        {
          id: 'test',
          name: 'Claude test',
          kind: 'claude-cli',
          baseUrl: '',
          model: '',
          vision: false,
          cliPath: executable,
        },
        'system',
        'prompt',
      ),
    ).toBe('Mock answer');
    const args = JSON.parse(await readFile(captured, 'utf8'));
    expect(args[args.indexOf('--tools') + 1]).toBe('');
    expect(args).toContain('--strict-mcp-config');
    expect(args).toContain('--no-session-persistence');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
