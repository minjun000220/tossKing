import { useLocalStt, preloadLocal, transcribeLocal } from './localStt.js';
export { useLocalStt };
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
// 휴대폰(안드로이드·아이폰)은 녹음이 마이크를 잡고 있으면 음성 인식이 글자를 못 받는다 → 휴대폰은 받아쓰기만 한다
export const isMobile = typeof navigator !== 'undefined'
  && (/Android|iPad|iPhone|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
export const recSupported = !isMobile && typeof window !== 'undefined' && !!(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';

// 브라우저 음성 인식이 안 되는 곳(아이폰, 삼성 인터넷 등)은 기기 내장 인식(Whisper)으로 받아 적는다
export const voiceOK = srSupported || useLocalStt;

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

// 답변 하나를 녹음하면서 받아쓴다. stop() → { transcript, audioUrl, duration }
export async function startCapture() {
  if (useLocalStt) return startLocalCapture();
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
    releaseMic(); // 휴대폰: 열려 있는 마이크가 있으면 인식이 안 된다
  }

  const finals = [];
  let interim = '';
  let active = true;
  let rec = null;
  let ended = Promise.resolve();
  const startRec = () => {
    if (!SR || !active) return;
    rec = new SR();
    rec.lang = 'en-US';
    // 휴대폰 크롬은 continuous 모드에서 같은 말을 반복해 돌려주는 문제가 있어 한 문장씩 받고 다시 시작한다
    rec.continuous = !isMobile;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let resolveEnd;
    ended = new Promise((r) => { resolveEnd = r; });
    rec.onresult = (e) => {
      interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finals.push(r[0].transcript.trim());
        else interim += r[0].transcript;
      }
      capture.onUpdate?.([...finals, interim].join(' ').trim());
    };
    rec.onerror = (e) => { if (e.error === 'not-allowed') active = false; };
    rec.onend = () => {
      if (interim.trim()) { finals.push(interim.trim()); interim = ''; }
      resolveEnd();
      // 크롬은 말을 잠깐 멈추면 인식을 끝내므로 녹음 중이면 다시 시작
      if (active) setTimeout(startRec, 50);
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
      if (interim.trim()) finals.push(interim.trim());
      return { transcript: finals.join(' ').replace(/\s+/g, ' ').trim(), audioUrl: await audio, duration: (Date.now() - started) / 1000 };
    },
  };
  return capture;
}

// 기기 내장 인식: 녹음했다가 멈추면 휴대폰 안에서 글자로 바꾼다. stop(onProgress) → { transcript, audioUrl, duration }
// 아이폰: 소리(질문 음성·효과음)가 재생 중이면 녹음이 무음이 될 수 있어서, 녹음 전에 모두 멈춘다
async function quietAudio() {
  stopSpeaking();
  await new Promise((r) => setTimeout(r, 350)); // 삐 소리가 끝날 때까지
  try { if (actx && actx.state === 'running') await actx.suspend(); } catch { /* */ }
}
// 쓸 수 있는 마이크: 시작 버튼을 누를 때 연 마이크가 살아 있으면 그대로, 아니면 새로 연다
async function liveMic() {
  const ok = stream && stream.getAudioTracks().some((t) => t.readyState === 'live' && !t.muted);
  if (ok) return stream;
  releaseMic();
  stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  return stream;
}

async function startLocalCapture() {
  await quietAudio();
  const started = Date.now();
  const s = await liveMic();
  const chunks = [];
  // 녹음 형식도 opicclass(아이폰 홈 화면 앱에서 확인됨)와 같게
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
  const recorder = new MediaRecorder(s, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.start(1000);
  preloadLocal(); // 말하는 동안 모델을 미리 불러 둔다
  return {
    onUpdate: null,
    local: true,
    async stop(onProgress) {
      const duration = (Date.now() - started) / 1000;
      const blob = await new Promise((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || mime || 'audio/webm' }));
        try { if (recorder.state !== 'inactive') recorder.stop(); else recorder.onstop(); } catch { resolve(new Blob(chunks)); }
      });
      const audioUrl = URL.createObjectURL(blob);
      try {
        return { transcript: (await transcribeLocal(blob, onProgress)).replace(/\s+/g, ' ').trim(), audioUrl, duration };
      } catch (e) {
        return { transcript: '', audioUrl, duration, error: `기기 내장 인식에 실패했어요: ${e.message}` };
      }
    },
  };
}

// 단어 하나 인식 (발음 연습용). 후보 여러 개를 돌려준다.
export async function recognizeOnce({ timeout = 5000, onProgress } = {}) {
  if (useLocalStt) {
    try {
      const c = await startLocalCapture();
      await new Promise((r) => setTimeout(r, 3000)); // 단어 하나: 3초 녹음
      const r = await c.stop(onProgress);
      return r.error ? null : [r.transcript.replace(/[.,!?]+/g, '').trim()];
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
    r.onerror = () => {};
    r.onend = () => { clearTimeout(t); resolve(out); };
    try { r.start(); } catch { resolve(null); }
  });
}
