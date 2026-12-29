// 사람 목소리가 나는 구간만 골라내는 감지기 (공개 모델 Silero VAD)
import sherpa from 'sherpa-onnx-node';

const WINDOW = 512;

export class Vad {
  constructor(model, { silence = 0.7, maxSpeech = 15 } = {}) {
    this.vad = new sherpa.Vad({
      sileroVad: { model, threshold: 0.45, minSpeechDuration: 0.2, minSilenceDuration: silence, maxSpeechDuration: maxSpeech, windowSize: WINDOW },
      sampleRate: 16000, numThreads: 1, provider: 'cpu',
    }, 60);
    this.rest = new Float32Array(0);
  }

  get speaking() { return this.vad.isDetected(); }

  // 16kHz 소리를 이어서 넣으면, 그 사이 끝난 말 구간들을 { start, end } (샘플 번호) 로 돌려준다
  push(samples) {
    const all = new Float32Array(this.rest.length + samples.length);
    all.set(this.rest); all.set(samples, this.rest.length);
    let i = 0;
    for (; i + WINDOW <= all.length; i += WINDOW) this.vad.acceptWaveform(all.slice(i, i + WINDOW));
    this.rest = all.slice(i);
    return this.#drain();
  }

  flush() { this.vad.flush(); this.rest = new Float32Array(0); return this.#drain(); }

  reset() { this.vad.reset(); this.vad.clear(); this.rest = new Float32Array(0); }

  #drain() {
    const out = [];
    while (!this.vad.isEmpty()) {
      const s = this.vad.front(false);
      out.push({ start: s.start, end: s.start + s.samples.length });
      this.vad.pop();
    }
    return out;
  }
}
