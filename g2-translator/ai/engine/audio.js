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
