/** Optional real vendor CLI / local SSE fixture validation. Does not use a model account. */
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
if (!process.env.RA_CLAUDE_BINARY)
  throw new Error(
    'Set RA_CLAUDE_BINARY to an installed Claude native executable. Only a local API fixture is used; no paid inference.',
  );
const state = await mkdtemp(join(tmpdir(), 'ra-claude-protocol-'));
const cli = process.env.RA_CLAUDE_BINARY;
const version = (await promisify(execFile)(cli, ['--version'])).stdout.trim();
const requests = [];
const answer = JSON.stringify({ message: 'READY', action: null, done: true });
const server = createServer((req, res) => {
  let raw = '';
  req.on('data', (b) => (raw += b));
  req.on('end', () => {
    let body = {};
    try {
      body = JSON.parse(raw || '{}');
    } catch {}
    if (req.url.includes('/count_tokens')) {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ input_tokens: 100 }));
      return;
    }
    if (req.url.includes('/messages')) {
      requests.push(body);
      const message = {
        id: 'msg_fixture',
        type: 'message',
        role: 'assistant',
        model: body.model || 'claude-sonnet-5',
        content: [{ type: 'text', text: answer }],
        stop_reason: 'end_turn',
        stop_sequence: null,
        usage: { input_tokens: 20, output_tokens: 20 },
      };
      if (body.stream) {
        res.setHeader('Content-Type', 'text/event-stream');
        const event = (type, data) =>
          res.write('event: ' + type + '\ndata: ' + JSON.stringify({ type, ...data }) + '\n\n');
        event('message_start', {
          message: {
            ...message,
            content: [],
            stop_reason: null,
            usage: { input_tokens: 20, output_tokens: 0 },
          },
        });
        event('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
        event('content_block_delta', { index: 0, delta: { type: 'text_delta', text: answer } });
        event('content_block_stop', { index: 0 });
        event('message_delta', {
          delta: { stop_reason: 'end_turn', stop_sequence: null },
          usage: { output_tokens: 20 },
        });
        event('message_stop', {});
        res.end();
      } else {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(message));
      }
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.end('{}');
    }
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
process.env.ANTHROPIC_BASE_URL = 'http://127.0.0.1:' + server.address().port;
process.env.ANTHROPIC_API_KEY = 'sk-ant-fixture-only-not-a-real-key';
process.env.CLAUDE_CONFIG_DIR = state;
delete process.env.CLAUDE_CODE_OAUTH_TOKEN;
delete process.env.ANTHROPIC_AUTH_TOKEN;
process.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = '1';
await mkdir(process.env.CLAUDE_CONFIG_DIR, { recursive: true });
await mkdir('.work/claude-protocol', { recursive: true });
await build({
  entryPoints: ['electron/core/providers.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: '.work/claude-protocol/providers.mjs',
});
const { complete, parseDecision } = await import(
  pathToFileURL(resolve('.work/claude-protocol/providers.mjs')).href
);
const provider = {
  id: 'protocol-fixture',
  name: 'Installed Claude protocol fixture',
  kind: 'claude-cli',
  baseUrl: '',
  model: 'claude-sonnet-5',
  vision: true,
  cliPath: cli,
};
try {
  const result = await complete(
    provider,
    'Do not use tools. Return ONLY JSON {"message":"READY","action":null,"done":true}.',
    'Inspect this protocol test image.',
    {
      dataUrl:
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZpEAAAAASUVORK5CYII=',
      width: 1,
      height: 1,
      source: 'browser',
      capturedAt: Date.now(),
    },
    AbortSignal.timeout(60000),
  );
  const decision = parseDecision(result);
  const hasImage = requests.some((r) => JSON.stringify(r.messages).includes('iVBORw0KGgo'));
  const report = {
    date: new Date().toISOString(),
    cli: version,
    platform: process.platform,
    transport: 'real CLI against isolated local Anthropic-compatible SSE fixture',
    paidInference: false,
    decision,
    hasImage,
    requests: requests.length,
  };
  if (!hasImage) throw new Error('CLI did not forward image payload');
  await writeFile('docs/validation/claude-cli-protocol.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  server.closeAllConnections();
  server.close();
  await rm(state, { recursive: true, force: true });
}
