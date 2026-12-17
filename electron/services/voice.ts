import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Settings } from '../../shared/types';
import { endpoint } from '../core/network';
import { localTranscribe } from './local-speech';
export async function transcribe(
  bytes: ArrayBuffer,
  mime: string,
  voice: Settings['voice'],
  key: string,
  signal?: AbortSignal,
) {
  if (bytes.byteLength > 12_000_000) throw new Error('Audio chunk exceeds 12 MB');
  if (
    ![
      'audio/webm',
      'audio/webm;codecs=opus',
      'audio/ogg',
      'audio/ogg;codecs=opus',
      'audio/wav',
      'audio/mp4',
    ].includes(mime)
  )
    throw new Error('Unsupported audio format');
  const extension = mime.includes('mp4')
    ? 'm4a'
    : mime.includes('wav')
      ? 'wav'
      : mime.includes('ogg')
        ? 'ogg'
        : 'webm';
  if (voice.mode === 'local') {
    const dir = await mkdtemp(join(tmpdir(), 'open-skydive-ra-audio-'));
    try {
      const path = join(dir, `voice.${extension}`);
      await writeFile(path, Buffer.from(bytes));
      return await localTranscribe(
        {
          path,
          model: voice.localModel,
          language: voice.language,
          prompt: voice.vocabulary || undefined,
        },
        signal,
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: mime }), `voice.${extension}`);
  form.append('model', voice.model);
  if (voice.language !== 'auto')
    form.append(
      /^gpt-transcribe(?:$|[-.])/i.test(voice.model) ? 'languages[]' : 'language',
      voice.language,
    );
  if (voice.vocabulary?.trim()) form.append('prompt', voice.vocabulary.trim());
  const response = await fetch(endpoint(voice.baseUrl, 'audio/transcriptions'), {
    method: 'POST',
    headers: key ? { Authorization: `Bearer ${key}` } : {},
    body: form,
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(120000)])
      : AbortSignal.timeout(120000),
  });
  if (!response.ok)
    throw new Error(`Speech API ${response.status}: ${(await response.text()).slice(0, 500)}`);
  const result = await response.json();
  return String(result.text || '').trim();
}
