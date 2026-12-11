// 기기 내장 음성 인식 (opicclass 와 같은 방식: Whisper tiny.en 을 휴대폰·PC 안에서 직접 실행)
// 서버나 API 키가 필요 없고, 녹음은 기기 밖으로 나가지 않는다. 모델(약 40MB)은 처음 한 번만 내려받는다.
// 브라우저 음성 인식이 안 되는 곳(아이폰 홈 화면 앱, 삼성 인터넷, 음성 인식이 없는 브라우저)에서만 쓴다.

const canRecord = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
const hasSR = typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
export const localSupported = canRecord && !!window.Worker && typeof WebAssembly === 'object';

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
const standalone = typeof window !== 'undefined' && (window.navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches);
// 브라우저 인식이 잘 안 되는 곳: 아이폰·아이패드(사파리·홈 화면 앱 모두), 삼성 인터넷
export const browserSrUnreliable = isIOS || /SamsungBrowser/.test(ua);
// 기기 내장 인식을 쓸까?
export const useLocalStt = localSupported && (browserSrUnreliable || !hasSR);

let worker = null;
let seq = 0;
const pending = new Map();
let progressFn = null;

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./localWorker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.type === 'progress' || data.type === 'working') { progressFn?.(data); return; }
      const job = pending.get(data.id);
      if (!job) return;
      pending.delete(data.id);
      if (data.type === 'error') job.reject(new Error(data.message)); else job.resolve(data);
    };
    worker.onerror = (e) => {
      pending.forEach((j) => j.reject(new Error(e.message || '음성 인식 엔진 오류')));
      pending.clear();
      worker = null;
    };
  }
  return worker;
}
const send = (msg, transfer) => new Promise((resolve, reject) => {
  const id = ++seq;
  pending.set(id, { resolve, reject });
  getWorker().postMessage({ ...msg, id }, transfer || []);
});

// 녹음을 시작할 때 미리 불러 두면 말하는 동안 모델이 준비된다.
export function preloadLocal(onProgress) {
  if (onProgress) progressFn = onProgress;
  return send({ type: 'load' }).catch(() => {});
}

// 녹음 파일 → 16kHz 모노 PCM
export async function toPcm16k(blob) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  let buf;
  try {
    const bytes = await blob.arrayBuffer();
    // 옛 Safari 는 콜백 방식만 지원한다.
    buf = await new Promise((res, rej) => {
      const p = ctx.decodeAudioData(bytes, res, rej);
      if (p?.then) p.then(res, rej);
    });
  } finally {
    ctx.close?.();
  }
  const mono = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) mono[i] += d[i] / buf.numberOfChannels;
  }
  if (buf.sampleRate === 16000) return mono;
  try {
    const off = new OfflineAudioContext(1, Math.ceil(buf.duration * 16000), 16000);
    const src = off.createBufferSource();
    const one = off.createBuffer(1, mono.length, buf.sampleRate);
    one.copyToChannel(mono, 0);
    src.buffer = one;
    src.connect(off.destination);
    src.start();
    // 사파리는 오디오 버퍼의 메모리를 워커로 넘기지 못하므로 복사본을 만든다
    return new Float32Array((await off.startRendering()).getChannelData(0));
  } catch {
    // 직접 다시 샘플링 (선형 보간)
    const ratio = buf.sampleRate / 16000;
    const out = new Float32Array(Math.floor(mono.length / ratio));
    for (let i = 0; i < out.length; i++) {
      const x = i * ratio, k = Math.floor(x), f = x - k;
      out[i] = mono[k] * (1 - f) + (mono[k + 1] ?? mono[k]) * f;
    }
    return out;
  }
}

// 녹음 크기(가장 큰 소리). 0 에 가까우면 마이크가 소리를 못 받은 것
export const peakOf = (pcm) => { let m = 0; for (let i = 0; i < pcm.length; i++) { const v = Math.abs(pcm[i]); if (v > m) m = v; } return m; };

export async function transcribeLocal(blob, onProgress) {
  progressFn = onProgress || null;
  const pcm = await toPcm16k(blob);
  if (pcm.length < 16000 * 0.3) return '';
  if (peakOf(pcm) < 0.003) throw new Error('녹음된 소리가 없어요 (마이크 입력 없음)');
  const r = await send({ type: 'run', audio: pcm }, [pcm.buffer]);
  // 조용한 녹음이면 Whisper 가 [BLANK_AUDIO], (music) 같은 표시를 돌려준다 → 빼기
  return (r.text || '').replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, ' ').replace(/\s+/g, ' ').trim();
}

// 모델 파일 크기는 내려받으면서 하나씩 알려지므로, 전체는 알려진 크기(약 41MB) 이상으로 잡는다.
const MODEL_BYTES = 41e6;
export const progressText = (p) => {
  if (p?.type !== 'progress') return '답변 처리 중…';
  const total = Math.max(p.total, MODEL_BYTES);
  return `답변 처리 중… ${Math.min(99, Math.round((p.loaded / total) * 100))}%`;
};
