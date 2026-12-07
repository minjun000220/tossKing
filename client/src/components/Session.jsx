import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { getMic, releaseMic, speak, stopSpeaking, srSupported, recSupported } from '../lib/speech.js';
import { buildItems } from '../lib/scoring.js';
import QuestionRunner from './QuestionRunner.jsx';
import InfoTable from './InfoTable.jsx';
import ResultView from './ResultView.jsx';
import QuestionPreview from './QuestionPreview.jsx';
import { useAuth } from '../App.jsx';

// 연습/모의고사 공통 진행: 시작 → (Part 4 정보 읽기 45초) → 문항들 → 채점(AI 또는 자체) → 결과 저장
export default function Session({ questions, kind, itemKey, title, part, defaultMode = 'practice', onFinished }) {
  const { user, config } = useAuth();
  const [stage, setStage] = useState('start');
  const [mode, setMode] = useState(defaultMode);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [left, setLeft] = useState(0);
  const [micErr, setMicErr] = useState('');
  const [res, setRes] = useState(null);
  const [preview, setPreview] = useState(true);
  const timer = useRef(null);
  const ansRef = useRef([]);

  useEffect(() => () => { clearInterval(timer.current); stopSpeaking(); releaseMic(); }, []);

  const begin = async () => {
    setMicErr('');
    if (recSupported) {
      try { await getMic(); } catch { setMicErr('마이크 권한이 필요해요. 브라우저 주소창의 🔒 아이콘에서 마이크를 허용해 주세요.'); return; }
    }
    goTo(0);
  };

  const goTo = (i) => {
    if (i >= questions.length) return grade();
    const q = questions[i];
    const prev = questions[i - 1];
    setIdx(i);
    // Part 4 첫 문항 전: 정보 읽기 45초
    if (q.part === 4 && (!prev || prev.part !== 4)) {
      setStage('read');
      speak(q.caller || '');
      const end = Date.now() + 45000;
      setLeft(45);
      clearInterval(timer.current);
      timer.current = setInterval(() => {
        const l = Math.max(0, (end - Date.now()) / 1000);
        setLeft(l);
        if (l <= 0) { clearInterval(timer.current); setStage('run'); }
      }, 250);
      return;
    }
    setStage('run');
  };

  const answered = (i, r) => {
    ansRef.current[i] = r;
    setAnswers([...ansRef.current]);
    setTimeout(() => goTo(i + 1), mode === 'exam' ? 1200 : 600);
  };

  const grade = async () => {
    setStage('grading');
    releaseMic();
    const items = buildItems(questions, ansRef.current);
    let grader = 'auto';
    if (config?.aiGrading) {
      try {
        const g = await api.post('/api/grade', {
          itemKey,
          answers: items.map((it) => ({ transcript: it.transcript, duration: it.duration, accuracy: it.accuracy, auto: it.auto })),
        });
        if (g.ai) {
          grader = 'ai';
          g.results.forEach((r, i) => {
            if (!r) return;
            // Part 1 은 단어별 발음 비교 점수를 유지하고 AI 의견만 붙인다.
            if (items[i].part !== 1) items[i].auto = r.score;
            items[i].ai = { feedback: r.feedback, corrections: r.corrections, better: r.better };
            items[i].grader = 'ai';
          });
        }
      } catch { /* AI 실패 → 자체 채점 */ }
    }
    let saved = null;
    try {
      saved = await api.post('/api/attempts', { kind, part, itemKey, title, data: { items, grader, mode } });
    } catch { /* 저장 실패해도 결과는 보여 줌 */ }
    setRes({ items, grader, id: saved?.id });
    setStage('result');
    onFinished?.();
  };

  const restart = () => { ansRef.current = []; setAnswers([]); setRes(null); setIdx(0); setStage('start'); };

  if (stage === 'start') {
    return (
      <div className="card runner">
        <h2>{title}</h2>
        <p className="muted">총 {questions.length}문항 · 각 문항은 준비 시간 후 삐 소리와 함께 답변 녹음이 시작됩니다.</p>
        <div className="seg">
          <button className={mode === 'practice' ? 'on' : ''} onClick={() => setMode('practice')}>연습 모드</button>
          <button className={mode === 'exam' ? 'on' : ''} onClick={() => setMode('exam')}>실전 모드</button>
        </div>
        <p className="muted small">
          {mode === 'practice' ? '연습 모드: 질문 글자를 보여 주고, 준비 시간 건너뛰기·답변 일찍 끝내기가 가능해요.' : '실전 모드: Part 3·4 질문은 듣기로만, 시간은 실제 시험과 똑같이 진행돼요.'}
        </p>
        <p className="small">
          {config?.aiGrading ? <span className="badge b-ai">AI 채점 사용 중</span> : <span className="badge b-auto">자체 채점</span>}
          {!srSupported && <span className="warn"> · 이 브라우저는 음성 인식이 안 돼요. 크롬(Chrome) 또는 엣지를 권장합니다.</span>}
        </p>
        {micErr && <p className="error">{micErr}</p>}
        <div className="row"><button className="btn primary" onClick={begin}>🎙️ 시작하기</button></div>
        <div className="row" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--line-2)', paddingTop: 16 }}>
          <h3>📄 문제 {questions.length > 1 ? `(${questions.length}문항)` : ''}</h3>
          <button className="btn ghost xs" onClick={() => setPreview(!preview)}>{preview ? '문제 숨기기 (실전처럼 풀기)' : '문제 보기'}</button>
        </div>
        {preview && <QuestionPreview questions={questions} editable={user.role === 'teacher'} />}
      </div>
    );
  }

  if (stage === 'read') {
    const q = questions[idx];
    return (
      <div className="card runner">
        <div className="timer prep">
          <span className="label">정보 읽기</span>
          <span className="clock">{Math.ceil(left)}s</span>
          <div className="tbar"><i style={{ width: `${(left / 45) * 100}%` }} /></div>
          {mode === 'practice' && <button className="btn ghost sm" onClick={() => { clearInterval(timer.current); setStage('run'); }}>건너뛰기 →</button>}
        </div>
        {q.caller && <p className="intro-text">📞 {mode === 'practice' ? q.caller : '(전화 내용을 들으세요)'}</p>}
        <InfoTable info={q.info} />
      </div>
    );
  }

  if (stage === 'run') {
    const q = questions[idx];
    const firstOf3 = q.part === 3 && questions[idx - 1]?.part !== 3;
    return (
      <div className="card">
        <div className="progress" style={{ marginBottom: 16 }}><i style={{ width: `${(idx / questions.length) * 100}%` }} /></div>
        <QuestionRunner key={idx} q={q} mode={mode} readIntro={firstOf3} editable={user.role === 'teacher'}
          label={`${idx + 1} / ${questions.length}`} onDone={(r) => answered(idx, r)} />
      </div>
    );
  }

  if (stage === 'grading') {
    return <div className="card loading">{config?.aiGrading ? '🤖 AI가 채점하는 중… (10~30초)' : '채점하는 중…'}</div>;
  }

  return (
    <div className="runner">
      <ResultView items={res.items} questions={questions} audios={answers.map((a) => a?.audioUrl)} grader={res.grader}
        studentId={user.role === 'student' ? undefined : false} />
      <div className="row">
        <button className="btn primary" onClick={restart}>다시 풀기</button>
        {res.id && <Link className="btn ghost" to={`/attempts/${res.id}`}>저장된 기록 보기</Link>}
        <span className="muted small">녹음 파일은 이 화면에서만 들을 수 있어요 (서버에 저장되지 않음).</span>
      </div>
    </div>
  );
}
