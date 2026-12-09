import { useEffect, useRef, useState } from 'react';
import { beep, speak, stopSpeaking, startCapture, srSupported, srHelp, useServerSTT } from '../lib/speech.js';
import { useAuth } from '../App.jsx';
import PictureScene from './PictureScene.jsx';
import InfoTable from './InfoTable.jsx';
import { PART_NAMES } from './ui.jsx';

// 문항 하나: (듣기) → 준비 → 답변(녹음+받아쓰기) → onDone
export default function QuestionRunner({ q, mode, label, onDone, editable, readIntro }) {
  const [phase, setPhase] = useState('listen');
  const [left, setLeft] = useState(0);
  const [live, setLive] = useState('');
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState(null);
  const [img, setImg] = useState(q.image);
  const { config } = useAuth();
  const server = useServerSTT(config);
  const cap = useRef(null);
  const alive = useRef(true);
  const timer = useRef(null);
  const showQ = mode === 'practice' || q.part !== 4; // 실제 시험처럼 Part 4 질문만 듣기로만

  const clear = () => { clearInterval(timer.current); timer.current = null; };
  const countdown = (sec, next) => {
    clear();
    const end = Date.now() + sec * 1000;
    setLeft(sec);
    timer.current = setInterval(() => {
      const l = Math.max(0, (end - Date.now()) / 1000);
      setLeft(l);
      if (l <= 0) { clear(); next(); }
    }, 200);
  };

  const finishSpeak = async () => {
    clear();
    const c = cap.current;
    cap.current = null;
    beep(520, 250);
    if (server) setPhase('converting');
    const r = c ? await c.stop() : { transcript: '', audioUrl: null, duration: q.speak, failed: 'mic' };
    if (!alive.current) return;
    if ((!srSupported && !server) || r.failed) { setResult(r); setPhase('type'); return; }
    setPhase('done');
    onDone(r);
  };

  const startSpeak = async () => {
    setPhase('starting');
    beep(880, 300);
    try {
      cap.current = await startCapture({ server });
      cap.current.onUpdate = setLive;
    } catch { cap.current = null; }
    if (!alive.current) { cap.current?.stop(); return; }
    setPhase('speak');
    countdown(q.speak, finishSpeak);
  };

  const startPrep = () => {
    setPhase('prep');
    countdown(q.prep, startSpeak);
  };

  useEffect(() => {
    alive.current = true;
    (async () => {
      setPhase('listen');
      if (readIntro && q.intro) await speak(q.intro);
      if (!alive.current) return;
      if (q.part >= 3 && q.question) {
        await speak(q.question);
        // Q10 은 실제 시험에서 두 번 들려준다
        if (alive.current && q.part === 4 && q.speak >= 30) { await new Promise((r) => setTimeout(r, 600)); await speak(q.question); }
      }
      if (alive.current) startPrep();
    })();
    return () => { alive.current = false; clear(); stopSpeaking(); cap.current?.stop(); cap.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const total = phase === 'prep' ? q.prep : q.speak;
  const pct = total ? (left / total) * 100 : 0;

  return (
    <div className="runner">
      <div className="qhead">
        <div className="row">
          <span className="qno">{label || `Question ${q.no}`}</span>
          <b>Part {q.part} · {PART_NAMES[q.part]}</b>
        </div>
        {mode === 'practice' && phase === 'prep' && <button className="btn ghost sm" onClick={() => { clear(); startSpeak(); }}>준비 건너뛰기 →</button>}
        {mode === 'practice' && phase === 'speak' && <button className="btn primary sm" onClick={finishSpeak}>답변 끝내기 ■</button>}
      </div>

      <div className={`timer ${phase}`}>
        {phase === 'starting' && <span className="label">🎙️ 녹음 준비 중…</span>}
        {phase === 'converting' && <span className="label">✍️ 답변을 글자로 바꾸는 중…</span>}
        {phase === 'listen' && <><span className="label">🔊 질문 듣는 중</span><span className="muted small">잠시 후 준비 시간이 시작됩니다.</span></>}
        {(phase === 'prep' || phase === 'speak') && (
          <>
            {phase === 'speak' && <span className="rec-dot" />}
            <span className="label">{phase === 'prep' ? '준비 시간' : '답변 시간'}</span>
            <span className="clock">{Math.ceil(left)}s</span>
            <div className="tbar"><i style={{ width: `${pct}%` }} /></div>
          </>
        )}
        {(phase === 'done' || phase === 'type') && <span className="label">✓ 답변 완료</span>}
      </div>

      {q.part === 3 && q.intro && <p className="intro-text">{q.intro}</p>}
      {q.part === 4 && <InfoTable info={q.info} />}
      {q.part === 1 && <div className="read-text">{q.text}</div>}
      {q.part === 2 && <PictureScene q={{ ...q, image: img }} editable={editable} onChange={setImg} />}
      {q.part >= 3 && (showQ
        ? <p className="question-text">{q.question}</p>
        : <div className="hidden-q">🎧 실전 모드: 질문은 듣기로만 제공됩니다.</div>)}

      {phase === 'speak' && server && <div className="live">🎙️ 녹음 중이에요. 답변이 끝나면 글자로 바꿔 드려요.</div>}
      {phase === 'speak' && !server && srSupported && <div className="live">{live || '말씀하세요… (받아쓰기가 여기에 표시됩니다)'}</div>}

      {phase === 'type' && (
        <div className="card">
          <p className="muted small">{result?.failed === 'server' ? `${result.message || '녹음을 글자로 바꾸지 못했어요.'}` : srHelp(result?.failed)} 채점을 위해 방금 말한 내용을 입력하세요.</p>
          {result?.audioUrl && <audio controls src={result.audioUrl} />}
          <textarea rows={4} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="내가 말한 내용" />
          <div className="row end"><button className="btn primary" onClick={() => { setPhase('done'); onDone({ ...result, transcript: typed }); }}>제출</button></div>
        </div>
      )}
    </div>
  );
}
