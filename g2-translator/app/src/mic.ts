// 노트북 마이크 → 안경과 같은 형식(16kHz 16비트 모노, 0.1초씩)
const WORKLET = `registerProcessor('tap', class extends AudioWorkletProcessor {
  process(inputs) { const x = inputs[0][0]; if (x) this.port.postMessage(x.slice()); return true; }
});`;

export class Mic {
  #ctx: AudioContext | null = null;
  #stream: MediaStream | null = null;
  level = 0;

  async start(deviceId: string, onPcm: (pcm: Uint8Array) => void) {
    this.stop();
    // 스피커에서 나는 외국어 영상으로도 시험할 수 있게 메아리 제거는 끈다
    const stream = this.#stream = await navigator.mediaDevices.getUserMedia({
      audio: { ...(deviceId ? { deviceId: { exact: deviceId } } : {}), channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true },
    });
    const ctx = this.#ctx = new AudioContext();
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const node = new AudioWorkletNode(ctx, 'tap');
    // 16kHz 로 줄이기 전에 고음을 가파르게 거른다. 덜 거르면 고음이 접혀 들어와 s, t, f 소리가 흐려진다.
    let from: AudioNode = ctx.createMediaStreamSource(stream);
    for (const q of [-5.9, -4.4, -0.9, 8.2]) from = from.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 7000, Q: q }));
    from.connect(node);
    const step = ctx.sampleRate / 16000;
    let pos = 0; let last = 0; let n = 0;
    let out = new Int16Array(1600);
    node.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
      let sum = 0;
      for (const v of data) sum += v * v;
      this.level = Math.sqrt(sum / data.length);
      for (; pos < data.length; pos += step) {
        const i = Math.floor(pos); const a = i ? data[i - 1] : last;
        out[n++] = Math.max(-1, Math.min(1, a + (data[i] - a) * (pos - i))) * 32767;
        if (n === 1600) { onPcm(new Uint8Array(out.buffer)); out = new Int16Array(1600); n = 0; }
      }
      pos -= data.length;
      last = data[data.length - 1];
    };
    await ctx.resume();
  }

  stop() {
    this.#stream?.getTracks().forEach((t) => t.stop());
    void this.#ctx?.close();
    this.#stream = null; this.#ctx = null; this.level = 0;
  }
}
