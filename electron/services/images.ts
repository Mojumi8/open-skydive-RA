import { writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import type { Provider } from '../../shared/types';
import { endpoint, publicUrl } from '../core/network';
import { Workspace } from '../core/workspace';
function format(bytes: Buffer) {
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'jpg';
  if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP')
    return 'webp';
  throw new Error('The image endpoint returned an unsupported or invalid image.');
}
export async function generateImage(
  workspace: Workspace,
  provider: Provider,
  args: { prompt: string; model: string; path: string },
  signal: AbortSignal,
) {
  if (!['openai', 'ollama'].includes(provider.kind))
    throw new Error('Choose an OpenAI-compatible image endpoint.');
  const response = await fetch(endpoint(provider.baseUrl, 'images/generations'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(provider.apiKey ? { Authorization: `Bearer ${provider.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: args.model,
      prompt: args.prompt,
      n: 1,
      ...(args.model.startsWith('dall-e') ? { response_format: 'b64_json' } : {}),
    }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(180000)]),
  });
  if (!response.ok)
    throw new Error(
      `Image API returned ${response.status}. Check image model access and endpoint support.`,
    );
  const result = await response.json();
  let bytes: Buffer;
  const item = result.data?.[0] || result.images?.[0];
  if (item?.b64_json) {
    if (item.b64_json.length > 34_000_000) throw new Error('Image exceeds 25 MB.');
    bytes = Buffer.from(item.b64_json, 'base64');
  } else if (item?.url) {
    const image = await fetch(publicUrl(item.url), {
      signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
    });
    if (!image.ok || !image.body) throw new Error('Could not retrieve the generated image.');
    const chunks: Uint8Array[] = [];
    let total = 0;
    for await (const chunk of image.body) {
      total += chunk.length;
      if (total > 25_000_000) throw new Error('Image exceeds 25 MB.');
      chunks.push(chunk);
    }
    bytes = Buffer.concat(chunks);
  } else
    throw new Error(
      'No image in the API response. Expected data[].b64_json, data[].url or images[].url.',
    );
  const extension = format(bytes);
  const path = args.path.slice(0, -extname(args.path).length) + '.' + extension;
  const target = await workspace.path(path, true);
  await writeFile(target, bytes, { flag: 'wx' });
  await workspace.write(
    `${path}.provenance.json`,
    JSON.stringify(
      {
        prompt: args.prompt,
        model: args.model,
        provider: provider.name,
        createdAt: new Date().toISOString(),
        kind: 'AI-generated conceptual image',
      },
      null,
      2,
    ),
  );
  return { path, format: extension, bytes: bytes.length };
}
