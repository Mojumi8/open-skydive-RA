import { expect, it, vi } from 'vitest';
import { transcribe } from '../../electron/services/voice';
import { defaultSettings } from '../../shared/defaults';
vi.mock('../../electron/services/local-speech', () => ({ localTranscribe: vi.fn() }));
it('sends microphone audio as multipart to a configurable speech API', async () => {
  const mock = vi
    .fn()
    .mockResolvedValue({ ok: true, json: async () => ({ text: 'Set the gain to 12 dB.' }) });
  vi.stubGlobal('fetch', mock);
  try {
    const voice = { ...defaultSettings.voice, baseUrl: 'http://localhost:9000/v1', language: 'zh' };
    const audio = new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0]).buffer;
    expect(await transcribe(audio, 'audio/wav', voice, 'test-secret')).toBe('Set the gain to 12 dB.');
    expect(mock.mock.calls[0][0]).toBe('http://localhost:9000/v1/audio/transcriptions');
    const init = mock.mock.calls[0][1];
    expect(init.headers.Authorization).toBe('Bearer test-secret');
    expect(init.body.get('model')).toBe('whisper-1');
    expect(init.body.get('language')).toBe('zh');
    expect(init.body.get('file').size).toBe(8);
  } finally {
    vi.unstubAllGlobals();
  }
});
it('uses the current GPT-Transcribe language array and sends optional vocabulary context', async () => {
  const mock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ text: '电容' }) });
  vi.stubGlobal('fetch', mock);
  try {
    const voice = {
      ...defaultSettings.voice,
      baseUrl: 'http://localhost:9000/v1',
      model: 'gpt-transcribe',
      language: 'zh',
      vocabulary: 'KiCad, 电阻, 电容',
    };
    await transcribe(new Uint8Array([1, 2]).buffer, 'audio/wav', voice, '');
    const form = mock.mock.calls[0][1].body;
    expect(form.get('languages[]')).toBe('zh');
    expect(form.has('language')).toBe(false);
    expect(form.get('prompt')).toBe('KiCad, 电阻, 电容');
  } finally {
    vi.unstubAllGlobals();
  }
});
