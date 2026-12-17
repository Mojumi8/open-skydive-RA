import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { knownNpmCli } from '../../electron/core/executables';
it('recognizes current native and legacy npm Claude layouts without executing a command shim', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ra-npm-cli-'));
  try {
    const root = join(dir, 'node_modules/@anthropic-ai/claude-code');
    await mkdir(join(root, 'bin'), { recursive: true });
    await writeFile(join(root, 'bin/claude.exe'), '#!/usr/bin/env node\nplaceholder');
    await writeFile(join(root, 'cli-wrapper.cjs'), '/* vendor wrapper fixture */');
    expect(knownNpmCli(dir, 'claude-cli')?.type).toBe('javascript');
    await writeFile(join(root, 'bin/claude.exe'), 'MZ native-header-fixture');
    expect(knownNpmCli(dir, 'claude-cli')).toEqual({
      type: 'native',
      path: join(root, 'bin/claude.exe'),
    });
    expect(knownNpmCli(dir, 'codex-cli')).toBeUndefined();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
