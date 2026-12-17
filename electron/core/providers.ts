import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Decision, Frame, Provider } from '../../shared/types';
import { decisionSchema } from '../../shared/types';
import { cliExecutable } from './executables';
import { endpoint, fetchJson } from './network';
import { runProcess } from './process';
export function parseDecision(text: string): Decision {
  let clean = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  try {
    return decisionSchema.parse(JSON.parse(clean));
  } catch {
    const start = clean.indexOf('{'),
      end = clean.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return decisionSchema.parse(JSON.parse(clean.slice(start, end + 1)));
      } catch {}
    }
    throw new Error(
      'The model did not return a valid action proposal. Try a model with reliable JSON / tool following. No action was executed.',
    );
  }
}
export async function complete(
  provider: Provider,
  system: string,
  prompt: string,
  frame?: Frame,
  signal?: AbortSignal,
): Promise<string> {
  if (provider.kind === 'codex-cli' || provider.kind === 'claude-cli')
    return cliComplete(provider, system, prompt, frame, signal);
  if (!provider.model.trim()) throw new Error('Choose a model ID in Settings first.');
  const image = provider.vision && frame ? frame : undefined;
  if (provider.kind === 'anthropic') {
    const content: unknown[] = [{ type: 'text', text: prompt }];
    if (image)
      content.push({
        type: 'image',
        source: { type: 'base64', media_type: 'image/png', data: image.dataUrl.split(',')[1] },
      });
    const result = await fetchJson(
      endpoint(provider.baseUrl, 'messages'),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': provider.apiKey || '',
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: provider.model,
          max_tokens: 4096,
          system,
          messages: [{ role: 'user', content }],
        }),
      },
      signal,
    );
    return (
      result.content
        ?.filter((x: { type: string }) => x.type === 'text')
        .map((x: { text: string }) => x.text)
        .join('\n') || ''
    );
  }
  const content = image
    ? [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: image.dataUrl } },
      ]
    : prompt;
  const result = await fetchJson(
    endpoint(provider.baseUrl, 'chat/completions'),
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(provider.apiKey ? { Authorization: `Bearer ${provider.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: provider.model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content },
        ],
        stream: false,
      }),
    },
    signal,
  );
  const answer = result.choices?.[0]?.message?.content;
  if (typeof answer !== 'string')
    throw new Error('The API returned no text message. Check the model and endpoint.');
  return answer;
}
async function cliComplete(
  p: Provider,
  system: string,
  prompt: string,
  frame?: Frame,
  signal?: AbortSignal,
) {
  const dir = await mkdtemp(join(tmpdir(), 'open-skydive-ra-'));
  try {
    const cli = p.cliPath?.trim() || (p.kind === 'codex-cli' ? 'codex' : 'claude');
    const image = p.vision && frame ? frame : undefined;
    let input = `${system}\n\n${prompt}`;
    let args: string[];
    if (p.kind === 'codex-cli') {
      args = [
        'exec',
        '--sandbox',
        'read-only',
        '--skip-git-repo-check',
        '--ephemeral',
        '--ignore-user-config',
        '--output-last-message',
        join(dir, 'answer.txt'),
      ];
      if (p.model) args.push('--model', p.model);
      if (frame && p.vision) {
        await writeFile(join(dir, 'screen.png'), Buffer.from(frame.dataUrl.split(',')[1], 'base64'));
        args.push('--image', join(dir, 'screen.png'));
      }
      args.push('-');
    } else {
      args = [
        '-p',
        '--safe-mode',
        '--output-format',
        image ? 'stream-json' : 'json',
        '--tools',
        '',
        '--strict-mcp-config',
        '--mcp-config',
        '{"mcpServers":{}}',
        '--no-session-persistence',
      ];
      if (image) {
        args.push('--input-format', 'stream-json', '--verbose');
        input =
          JSON.stringify({
            type: 'user',
            message: {
              role: 'user',
              content: [
                { type: 'text', text: input },
                {
                  type: 'image',
                  source: { type: 'base64', media_type: 'image/png', data: image.dataUrl.split(',')[1] },
                },
              ],
            },
            parent_tool_use_id: null,
          }) + '\n';
      }
      if (p.model) args.push('--model', p.model);
    }
    const resolved = cliExecutable(cli, p.kind as 'codex-cli' | 'claude-cli');
    const result = await runProcess(resolved.command, [...resolved.args, ...args], {
      cwd: dir,
      env: resolved.env,
      input,
      signal,
      timeout: 180000,
    });
    if (result.code !== 0)
      throw new Error(`${p.name} exited ${result.code}: ${result.stderr.slice(-1200)}`);
    if (p.kind === 'codex-cli') return await readFile(join(dir, 'answer.txt'), 'utf8');
    const parsed = image
      ? result.stdout
          .trim()
          .split(/\r?\n/)
          .map((line) => {
            try {
              return JSON.parse(line);
            } catch {
              return null;
            }
          })
          .filter((x) => x?.type === 'result')
          .at(-1)
      : JSON.parse(result.stdout);
    if (!parsed)
      throw new Error('Claude CLI returned no final result. Check its version and output format.');
    if (parsed.is_error) throw new Error(parsed.result || 'Claude CLI returned an error');
    return parsed.result || result.stdout;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
export async function testProvider(p: Provider, signal?: AbortSignal) {
  const result = await complete(
    p,
    'You are a connection test. Return the word READY.',
    'Return READY only.',
    undefined,
    signal,
  );
  return result.slice(0, 500);
}
export async function listModels(provider: Provider): Promise<string[]> {
  if (provider.kind.includes('cli')) return [];
  const headers: Record<string, string> =
    provider.kind === 'anthropic'
      ? { 'x-api-key': provider.apiKey || '', 'anthropic-version': '2023-06-01' }
      : provider.apiKey
        ? { Authorization: `Bearer ${provider.apiKey}` }
        : {};
  const data = await fetchJson(endpoint(provider.baseUrl, 'models'), { headers });
  return (data.data || data.models || [])
    .map((m: { id?: string; name?: string }) => m.id || m.name)
    .filter((m: unknown): m is string => typeof m === 'string')
    .sort()
    .slice(0, 1000);
}
