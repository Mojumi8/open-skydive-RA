import { afterEach, expect, it, vi } from 'vitest';
import { defaultSettings } from '../../shared/defaults';
import { VoiceCapture } from '../../src/lib/voice';
class Recognition {
  static latest: Recognition;
  onresult?: (event: any) => void;
  onerror?: (event: any) => void;
  onend?: () => void;
  abort = vi.fn();
  start = vi.fn();
  constructor() {
    Recognition.latest = this;
  }
  result(text: string) {
    this.onresult?.({ resultIndex: 0, results: [{ 0: { transcript: text }, isFinal: true }] });
  }
}
afterEach(() => vi.unstubAllGlobals());
async function listen() {
  vi.stubGlobal('window', {
    SpeechRecognition: Recognition,
    ra: { voiceCancel: vi.fn().mockResolvedValue(undefined) },
  });
  const onText = vi.fn(),
    onState = vi.fn(),
    onError = vi.fn();
  const capture = new VoiceCapture(onText, onState, vi.fn(), onError);
  await capture.start({ ...defaultSettings.voice, mode: 'browser' });
  return { capture, recognition: Recognition.latest, onText, onState, onError };
}
it('ignores late browser recognition results after the user stopped listening', async () => {
  const { capture, recognition, onText, onState } = await listen();
  recognition.result('Inspect the circuit.');
  expect(onText).toHaveBeenCalledWith('Inspect the circuit.');
  await capture.stop();
  recognition.result('This late instruction must not execute.');
  expect(onText).toHaveBeenCalledTimes(1);
  expect(onState).toHaveBeenLastCalledWith('off');
});
it('clears the listening state on recognition failure or an unexpected service end', async () => {
  const first = await listen();
  first.recognition.onerror?.({ error: 'not-allowed' });
  await vi.waitFor(() => expect(first.onState).toHaveBeenLastCalledWith('off'));
  expect(first.onError).toHaveBeenCalledWith('Speech recognition: not-allowed');
  first.recognition.result('Ignored after failed capture.');
  expect(first.onText).not.toHaveBeenCalled();
  const second = await listen();
  second.recognition.onend?.();
  await vi.waitFor(() => expect(second.onState).toHaveBeenLastCalledWith('off'));
  expect(second.recognition.abort).toHaveBeenCalled();
});
