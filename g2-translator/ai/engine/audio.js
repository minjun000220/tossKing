// 안경 마이크 형식(16kHz, 16비트, 모노 PCM)과 WAV 를 Float32 로 바꾼다.
export function pcm16ToFloat(buf) {
  const n = Math.floor(buf.length / 2);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = buf.readInt16LE(i * 2) / 32768;
  return out;
}

export function decodeAudio(buf) {
  if (buf.length < 12 || buf.toString('latin1', 0, 4) !== 'RIFF') return { samples: pcm16ToFloat(buf), sampleRate: 16000 };
  let rate = 0; let channels = 0; let bits = 0; let format = 0;
  for (let p = 12; p + 8 <= buf.length;) {
    const id = buf.toString('latin1', p, p + 4);
    const size = buf.readUInt32LE(p + 4);
    const at = p + 8;
    if (id === 'fmt ' && at + 16 <= buf.length) {
      format = buf.readUInt16LE(at); channels = buf.readUInt16LE(at + 2); rate = buf.readUInt32LE(at + 4); bits = buf.readUInt16LE(at + 14);
    }
    if (id === 'data') {
      if (format !== 1 || bits !== 16 || channels !== 1 || !rate) throw new Error('16비트 모노 PCM WAV 만 지원합니다');
      return { samples: pcm16ToFloat(buf.subarray(at, Math.min(buf.length, at + size))), sampleRate: rate };
    }
    p = at + size + (size % 2);
  }
  throw new Error('WAV 에 소리 데이터가 없습니다');
}

export function rms(samples) {
  let s = 0;
  for (const x of samples) s += x * x;
  return samples.length ? Math.sqrt(s / samples.length) : 0;
}

export function resample16k({ samples, sampleRate }) {
  if (sampleRate === 16000) return samples;
  const r = sampleRate / 16000;
  const out = new Float32Array(Math.floor(samples.length / r));
  for (let i = 0; i < out.length; i++) { // 줄일 때는 구간 평균으로 (고음이 접혀 잡음이 되는 것을 줄인다)
    const a = i * r; const from = Math.floor(a); const to = Math.max(from + 1, Math.min(samples.length, Math.ceil(a + r)));
    let s = 0;
    for (let k = from; k < to; k++) s += samples[k];
    out[i] = s / (to - from);
  }
  return out;
}

// 멀리서 작게 들린 말도 또렷한 크기로 키운다
export function normalize(samples, target = 0.08) {
  let mean = 0;
  for (const x of samples) mean += x;
  mean /= samples.length || 1;
  // 침묵이 섞여도 말소리 크기를 기준으로 삼도록, 0.1초 조각 중 큰 쪽의 크기를 쓴다
  const levels = [];
  for (let i = 0; i < samples.length; i += 1600) levels.push(rms(samples.subarray(i, i + 1600)));
  levels.sort((a, b) => a - b);
  const level = levels[Math.floor(levels.length * 0.8)] || 0;
  if (level < 1e-5) return samples;
  const gain = Math.min(200, target / level);
  return samples.map((x) => Math.max(-1, Math.min(1, (x - mean) * gain)));
}
