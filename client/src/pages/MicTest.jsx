import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getMic, releaseMic, speak, beep, startCapture, useLocalStt, srSupported } from '../lib/speech.js';
import { toPcm16k, peakOf, preloadLocal, transcribeLocal, browserSrUnreliable, localSupported } from '../lib/localStt.js';

// 음성 인식 점검: 단계마다 결과를 보여 줘서, 안 될 때 어디서 막히는지 화면만 보고 알 수 있게 한다.
const MIMES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export default function MicTest() {
  const [log, setLog] = useState([]);
  const [busy, setBusy] = useState(false);
  const add = (line) => setLog((l) => [...l, line]);

  const env = () => {
    const standalone = navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches;
    add(`기기: ${navigator.userAgent}`);
    add(`홈 화면 앱: ${standalone ? '예' : '아니오'} · 브라우저 인식: ${srSupported ? '있음' : '없음'} · 기기 내장 인식 사용: ${useLocalStt ? '예' : '아니오'} (가능 ${localSupported ? '예' : '아니오'}, 브라우저 인식 불안정 ${browserSrUnreliable ? '예' : '아니오'})`);
    add(`녹음 형식: ${typeof MediaRecorder === 'undefined' ? 'MediaRecorder 없음' : MIMES.filter((m) => MediaRecorder.isTypeSupported?.(m)).join(', ') || '(기본값)'}`);
  };

  const run = async (fn) => {
    setBusy(true); setLog([]);
    env();
    try { await fn(); } catch (e) { add(`❌ 오류: ${e?.name || ''} ${e?.message || e}`); }
    setBusy(false);
  };

  // A: 버튼을 누르자마자 3초 녹음 → 기기 내장 인식
  const testA = () => run(async () => {
    add('A. 마이크 열기…');
    releaseMic();
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const t = s.getAudioTracks()[0];
    add(`✅ 마이크: ${t?.label || '(이름 없음)'} · 상태 ${t?.readyState} · muted ${t?.muted}`);
    const mime = MIMES.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
    const rec = new MediaRecorder(s, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.start(1000);
    preloadLocal((p) => p.type === 'progress' && setLog((l) => [...l.filter((x) => !x.startsWith('모델 내려받는 중')), `모델 내려받는 중 ${Math.round((p.loaded / Math.max(p.total, 41e6)) * 100)}%`]));
    add('🎙️ 3초 동안 영어로 말하세요: "I like to drink coffee in the morning"');
    await wait(3500);
    const blob = await new Promise((res) => { rec.onstop = () => res(new Blob(chunks, { type: rec.mimeType || mime })); rec.stop(); });
    s.getTracks().forEach((x) => x.stop());
    add(`✅ 녹음: ${(blob.size / 1024).toFixed(1)}KB · ${blob.type || '(형식 없음)'}`);
    const pcm = await toPcm16k(blob);
    add(`✅ 소리 풀기: ${(pcm.length / 16000).toFixed(1)}초 · 최대 소리 ${peakOf(pcm).toFixed(3)} ${peakOf(pcm) < 0.003 ? '❌ (소리가 없음)' : ''}`);
    add('글자로 바꾸는 중… (처음엔 모델을 받느라 오래 걸려요)');
    const text = await transcribeLocal(blob);
    add(`✅ 결과: "${text}"`);
  });

  // B: 실제 시험과 같은 순서 (질문 음성 → 삐 → 녹음 3초 → 글자)
  const testB = () => run(async () => {
    add('B. 마이크 열기…');
    await getMic();
    add('✅ 마이크 열림. 질문 음성 재생…');
    await speak('Please answer after the beep.');
    beep(880, 300);
    const c = await startCapture();
    add(`🎙️ 녹음 중 (${c.local ? '기기 내장 인식' : '브라우저 인식'}) · 3초 동안 영어로 말하세요`);
    c.onUpdate = (t) => setLog((l) => [...l.filter((x) => !x.startsWith('듣는 중:')), `듣는 중: ${t}`]);
    await wait(3500);
    const r = await c.stop((p) => p.type === 'progress' && setLog((l) => [...l.filter((x) => !x.startsWith('모델 내려받는 중')), `모델 내려받는 중 ${Math.round((p.loaded / Math.max(p.total, 41e6)) * 100)}%`]));
    add(r.error ? `❌ ${r.error}` : `✅ 결과: "${r.transcript}"`);
  });

  return (
    <div className="page narrow">
      <Link to="/" className="back">← 홈</Link>
      <h1>🔧 음성 인식 점검</h1>
      <p className="muted">버튼을 누르고 3초 동안 영어로 말해 보세요. 안 되면 이 화면을 캡처해서 선생님께 보내 주세요.</p>
      <div className="row">
        <button className="btn primary" disabled={busy} onClick={testA}>A. 바로 녹음 테스트</button>
        <button className="btn soft" disabled={busy} onClick={testB}>B. 시험 순서대로 테스트</button>
      </div>
      {log.length > 0 && <pre className="transcript" style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>{log.join('\n')}</pre>}
    </div>
  );
}
