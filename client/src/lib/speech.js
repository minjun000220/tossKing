import { useEffect, useState } from 'react';

// ---------- TTS (브라우저 내장 Web Speech API) ----------
const LS_RATE = 'tk.rate';
const LS_VOICE = 'tk.voice';

export const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

function englishVoices() {
  if (!ttsSupported) return [];
  const all = speechSynthesis.getVoices().filter((v) => /^en[-_]/i.test(v.lang));
  const score = (v) => (/en[-_]US/i.test(v.lang) ? 0 : 1) + (/google|natural|neural|samantha|aria|jenny/i.test(v.name) ? 0 : 0.5);
  return all.sort((a, b) => score(a) - score(b));
}

const listeners = new Set();
let settings = {
  rate: Number(typeof localStorage !== 'undefined' && localStorage.getItem(LS_RATE)) || 1,
  voiceURI: (typeof localStorage !== 'undefined' && localStorage.getItem(LS_VOICE)) || '',
};
function setSettings(patch) {
  settings = { ...settings, ...patch };
  localStorage.setItem(LS_RATE, String(settings.rate));
  localStorage.setItem(LS_VOICE, settings.voiceURI);
  listeners.forEach((l) => l(settings));
}

export function useSpeechSettings() {
  const [s, setS] = useState(settings);
  const [voices, setVoices] = useState(englishVoices);
  useEffect(() => {
    listeners.add(setS);
    const upd = () => setVoices(englishVoices());
    if (ttsSupported) { speechSynthesis.addEventListener('voiceschanged', upd); upd(); }
    return () => {
      listeners.delete(setS);
      if (ttsSupported) speechSynthesis.removeEventListener('voiceschanged', upd);
    };
  }, []);
  return { ...s, voices, setRate: (rate) => setSettings({ rate }), setVoice: (voiceURI) => setSettings({ voiceURI }) };
}

// 텍스트를 읽는다. Promise 는 다 읽거나 취소되면 끝난다.
export function speak(text, { rate } = {}) {
  return new Promise((resolve) => {
    if (!ttsSupported || !text) return resolve(false);
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = rate || settings.rate;
    const voice = englishVoices().find((v) => v.voiceURI === settings.voiceURI) || englishVoices()[0];
    if (voice) u.voice = voice;
    let done = false;
    const fin = (ok) => { if (!done) { done = true; resolve(ok); } };
    u.onend = () => fin(true);
    u.onerror = () => fin(false);
    // 아주 긴 글에서 onend 가 안 오는 브라우저 대비
    setTimeout(() => fin(false), 2000 + text.length * 120);
    setTimeout(() => speechSynthesis.speak(u), 60);
  });
}
export const stopSpeaking = () => ttsSupported && speechSynthesis.cancel();

// ---------- 효과음 ----------
let actx = null;
export function beep(freq = 880, ms = 350) {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.15, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + ms / 1000);
    o.connect(g).connect(actx.destination);
    o.start();
    o.stop(actx.currentTime + ms / 1000);
  } catch { /* 소리 없이 진행 */ }
}

// ---------- 음성 인식 + 녹음 ----------
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const srSupported = !!SR;
// 아이폰/아이패드: 음성 인식과 녹음(마이크 스트림)을 동시에 쓰면 인식이 막힌다 → 받아쓰기만 한다
export const isIOS = typeof navigator !== 'undefined'
  && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
// 홈 화면에 추가한 앱(standalone)으로 열렸는가. 아이폰은 이 모드에서 브라우저 받아쓰기가 막혀 있다.
export const isStandalone = typeof window !== 'undefined'
  && (navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches);
// 안드로이드도 녹음(마이크 스트림)과 음성 인식을 동시에 쓰면 인식이 비어 버린다
export const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
export const isMobile = isIOS || isAndroid;
const mediaOK = typeof window !== 'undefined' && !!(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';
// 서버 받아쓰기를 써야 하는가 (config.transcribe: 서버에 OpenAI 키가 있음)
export const useServerSTT = (config) => !!config?.transcribe && mediaOK && (isMobile || !SR);
export const recSupported = !isMobile && typeof window !== 'undefined' && !!(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';

// 아이폰은 첫 소리(TTS/효과음)가 터치 안에서 시작돼야 이후에도 소리가 난다 → 시작 버튼에서 호출
export function unlockAudio() {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch { /* */ }
  try { if (ttsSupported) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch { /* */ }
}

let stream = null;
export async function getMic() {
  if (stream && stream.getTracks().some((t) => t.readyState === 'live')) return stream;
  stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  return stream;
}
export function releaseMic() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}

// 음성 인식이 안 될 때 안내
export function srHelp(err) {
  if (isIOS) {
    const standalone = navigator.standalone || window.matchMedia?.('(display-mode: standalone)').matches;
    return '아이폰에서 음성 인식이 안 됐어요. 설정 › 일반 › 키보드 › "받아쓰기 활성화"를 켜고, 설정 › Safari › 마이크 / 음성 인식을 "허용"으로 바꿔 주세요.'
      + (standalone ? ' 홈 화면 앱에서 계속 안 되면 Safari에서 사이트를 직접 열어 주세요.' : '');
  }
  if (!SR) return '이 브라우저는 음성 인식을 지원하지 않아요 (크롬/엣지 권장).';
  if (err === 'not-allowed' || err === 'service-not-allowed') return '마이크 권한이 꺼져 있어요. 주소창의 🔒 아이콘에서 마이크를 허용해 주세요.';
  return '음성 인식이 되지 않았어요. 마이크 연결을 확인해 주세요.';
}

const FATAL = new Set(['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported']);

// 답변 하나를 녹음하면서 받아쓴다. stop() → { transcript, audioUrl, duration, failed }
export async function startCapture({ server = false } = {}) {
  if (server) return startServerCapture();
  const started = Date.now();
  let recorder = null;
  const chunks = [];
  if (recSupported) {
    try {
      const s = await getMic();
      recorder = new MediaRecorder(s);
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.start();
    } catch { recorder = null; }
  } else {
    releaseMic(); // 모바일: 열려 있는 마이크가 있으면 인식이 안 된다
  }

  const finals = [];   // 끝난 인식 구간들
  let current = '';    // 진행 중인 구간 전체 (브라우저마다 결과 누적 방식이 달라 매번 처음부터 다시 만든다)
  let active = true;
  let failed = null;
  let restarts = 0;
  let rec = null;
  let ended = Promise.resolve();
  const text = () => [...finals, current].join(' ').replace(/\s+/g, ' ').trim();
  const startRec = () => {
    if (!SR || !active) return;
    rec = new SR();
    rec.lang = 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    current = '';
    let resolveEnd;
    ended = new Promise((r) => { resolveEnd = r; });
    rec.onresult = (e) => {
      current = Array.from(e.results).map((r) => r[0].transcript.trim()).join(' ');
      capture.onUpdate?.(text());
    };
    rec.onerror = (e) => {
      if (FATAL.has(e.error)) { failed = e.error; active = false; }
    };
    rec.onend = () => {
      if (current.trim()) finals.push(current.trim());
      current = '';
      resolveEnd();
      // 말을 잠깐 멈추면 인식이 끝나는 브라우저가 있어서, 녹음 중이면 다시 시작 (무한 반복 방지)
      if (active && restarts++ < 60) setTimeout(startRec, 120);
    };
    try { rec.start(); } catch { resolveEnd(); }
  };
  startRec();

  const capture = {
    onUpdate: null,
    async stop() {
      active = false;
      try { rec?.stop(); } catch { /* ignore */ }
      const audio = recorder
        ? new Promise((resolve) => {
          recorder.onstop = () => resolve(URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })));
          try { recorder.stop(); } catch { resolve(null); }
        })
        : Promise.resolve(null);
      await Promise.race([ended, new Promise((r) => setTimeout(r, 1500))]);
      const transcript = text();
      return { transcript, audioUrl: await audio, duration: (Date.now() - started) / 1000, failed: !transcript && (failed || !SR) ? (failed || 'unsupported') : null };
    },
  };
  return capture;
}

// 녹음만 하고, 끝나면 서버에서 글자로 바꾼다
async function sendForText(blob) {
  const res = await fetch('/api/transcribe', { method: 'POST', headers: { 'Content-Type': blob.type || 'audio/mp4' }, body: blob, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '받아쓰기 실패');
  return data.text || '';
}
async function startServerCapture() {
  const started = Date.now();
  const s = await getMic();
  const chunks = [];
  const recorder = new MediaRecorder(s);
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.start(1000);
  const capture = {
    onUpdate: null,
    server: true,
    async stop() {
      const duration = (Date.now() - started) / 1000;
      const blob = await new Promise((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/mp4' }));
        try { recorder.stop(); } catch { resolve(new Blob(chunks)); }
      });
      const audioUrl = URL.createObjectURL(blob);
      try {
        const transcript = await sendForText(blob);
        return { transcript, audioUrl, duration, failed: null };
      } catch (e) {
        return { transcript: '', audioUrl, duration, failed: 'server', message: e.message };
      }
    },
  };
  return capture;
}

// 단어 하나 인식 (발음 연습용). 후보 여러 개를 돌려준다.
export async function recognizeOnce({ timeout = 5000, server = false } = {}) {
  if (server) {
    try {
      const c = await startServerCapture();
      await new Promise((r) => setTimeout(r, 3000)); // 단어 하나: 3초 녹음
      const r = await c.stop();
      return r.failed ? null : [r.transcript.replace(/[.,!?]+$/g, '')];
    } catch { return null; }
  }
  return new Promise((resolve) => {
    if (!SR) return resolve(null);
    const r = new SR();
    r.lang = 'en-US';
    r.continuous = false;
    r.interimResults = false;
    r.maxAlternatives = 5;
    let out = [];
    const t = setTimeout(() => { try { r.stop(); } catch { /* */ } }, timeout);
    r.onresult = (e) => { out = Array.from(e.results[0]).map((a) => a.transcript.trim()); };
    let fatal = false;
    r.onerror = (e) => { if (FATAL.has(e.error)) fatal = true; };
    r.onend = () => { clearTimeout(t); resolve(fatal ? null : out); };
    try { r.start(); } catch { resolve(null); }
  });
}
