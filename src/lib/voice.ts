import type { Settings } from '../../shared/types';
export class VoiceCapture {
  private stream?: MediaStream;
  private audio?: AudioContext;
  private recorder?: MediaRecorder;
  private animation?: number;
  private speech?: any;
  private generation = 0;
  private pending: number | undefined;
  constructor(
    private onText: (text: string) => void,
    private onState: (state: string) => void,
    private onLevel: (level: number) => void,
    private onError: (message: string) => void,
  ) {}
  async start(settings: Settings['voice']) {
    await this.stop();
    const generation = ++this.generation;
    if (settings.mode === 'browser') {
      const Constructor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!Constructor)
        throw new Error(
          'Browser speech recognition is unavailable in this desktop runtime. Use API or local Whisper in Settings.',
        );
      this.speech = new Constructor();
      this.speech.continuous = true;
      this.speech.interimResults = false;
      this.speech.lang = settings.language === 'auto' ? 'en-US' : settings.language;
      this.speech.onresult = (event: any) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (generation !== this.generation) break;
          if (event.results[i].isFinal) this.deliver(event.results[i][0].transcript, settings);
        }
      };
      this.speech.onerror = (e: any) => {
        if (generation !== this.generation) return;
        this.onError(`Speech recognition: ${e.error}`);
        void this.stop();
      };
      this.speech.onend = () => {
        if (generation === this.generation) void this.stop();
      };
      this.speech.start();
      this.onState('listening');
      return;
    }
    try {
      this.onState('starting');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      if (generation !== this.generation) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      for (const track of stream.getAudioTracks()) {
        track.addEventListener(
          'ended',
          () => {
            if (generation !== this.generation) return;
            this.onError(
              'Microphone disconnected or permission was revoked. Reconnect the device and enable listening again.',
            );
            void this.stop();
          },
          { once: true },
        );
      }
      this.audio = new AudioContext();
      const source = this.audio.createMediaStreamSource(this.stream);
      const analyser = this.audio.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find((m) =>
        MediaRecorder.isTypeSupported(m),
      );
      if (!mime) throw new Error('No supported microphone recording codec.');
      let speaking = false,
        lastSpeech = 0,
        start = 0;
      const record = () => {
        const chunks: Blob[] = [];
        this.recorder = new MediaRecorder(this.stream!, { mimeType: mime });
        this.recorder.onerror = () => {
          if (generation !== this.generation) return;
          this.onError('Microphone recording failed. Check the device and enable listening again.');
          void this.stop();
        };
        this.recorder.ondataavailable = (e) => {
          if (e.data.size) chunks.push(e.data);
        };
        this.recorder.onstop = async () => {
          const blob = new Blob(chunks, { type: mime });
          if (generation !== this.generation || blob.size < 500) return;
          if (this.pending === generation) {
            this.onError('Still transcribing the previous phrase. Please wait for Listening.');
            return;
          }
          this.pending = generation;
          this.onState('transcribing');
          try {
            const text = await window.ra.transcribe(await blob.arrayBuffer(), mime);
            if (generation === this.generation && text) this.deliver(text, settings);
          } catch (e) {
            if (generation === this.generation) this.onError((e as Error).message);
          } finally {
            if (this.pending === generation) this.pending = undefined;
            if (generation === this.generation) this.onState('listening');
          }
        };
        this.recorder.start();
        start = performance.now();
      };
      const loop = () => {
        if (generation !== this.generation) return;
        analyser.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((s, x) => s + x * x, 0) / samples.length);
        this.onLevel(Math.min(1, rms * 8));
        const now = performance.now();
        if (rms > 0.018 && this.pending !== generation) {
          lastSpeech = now;
          if (!speaking) {
            speaking = true;
            record();
          }
        }
        if (speaking && (now - lastSpeech > 1000 || now - start > 18000)) {
          speaking = false;
          if (this.recorder?.state === 'recording') this.recorder.stop();
        }
        this.animation = requestAnimationFrame(loop);
      };
      loop();
      this.onState('listening');
    } catch (e) {
      await this.stop();
      throw e;
    }
  }
  private deliver(text: string, settings: Settings['voice']) {
    const wake = settings.wakeWord.trim();
    if (wake) {
      const index = text.toLocaleLowerCase().indexOf(wake.toLocaleLowerCase());
      if (index < 0) return;
      text = text.slice(index + wake.length).replace(/^[,，:：\s]+/, '');
    }
    if (text.trim()) this.onText(text.trim());
  }
  async stop() {
    this.generation++;
    this.pending = undefined;
    void window.ra.voiceCancel().catch(() => {});
    this.speech?.abort();
    this.speech = undefined;
    if (this.animation) cancelAnimationFrame(this.animation);
    if (this.recorder?.state === 'recording') this.recorder.stop();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
    await this.audio?.close().catch(() => {});
    this.audio = undefined;
    this.onLevel(0);
    this.onState('off');
  }
}
