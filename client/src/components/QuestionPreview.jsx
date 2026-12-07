import PictureScene from './PictureScene.jsx';
import InfoTable from './InfoTable.jsx';
import { speak, stopSpeaking } from '../lib/speech.js';
import { PART_NAMES } from './ui.jsx';

// 시작 전에 문제 내용을 그대로 보여 준다 (지문, 사진, 질문, 표, 모범 답안)
export default function QuestionPreview({ questions, editable }) {
  const shownIntro = new Set();
  const shownInfo = new Set();
  return (
    <div className="runner">
      {questions.map((q, i) => {
        const intro = q.part === 3 && q.intro && !shownIntro.has(q.intro);
        if (intro) shownIntro.add(q.intro);
        const info = q.part === 4 && q.info && !shownInfo.has(q.info.title);
        if (info) shownInfo.add(q.info.title);
        return (
          <div key={i} className="runner" style={{ gap: 10 }}>
            {intro && <p className="intro-text">{q.intro}</p>}
            {info && (
              <>
                {q.caller && <p className="intro-text">📞 {q.caller}</p>}
                <InfoTable info={q.info} />
              </>
            )}
            <div className="qhead">
              <div className="row">
                <span className="qno">{questions.length > 1 ? `Q${q.no}` : `Part ${q.part}`}</span>
                <b>{PART_NAMES[q.part]}</b>
                <span className="muted small">준비 {q.prep}초 · 답변 {q.speak}초</span>
              </div>
              <button className="btn ghost xs" onClick={() => { stopSpeaking(); speak(q.part === 1 ? q.text : q.question || q.description || ''); }}>🔊 들어 보기</button>
            </div>
            {q.part === 1 && <div className="read-text">{q.text}</div>}
            {q.part === 2 && <PictureScene q={q} editable={editable} />}
            {q.part >= 3 && <p className="question-text">{q.question}</p>}
            {q.sample && <details><summary>모범 답안 보기</summary><div className="sample" style={{ marginTop: 8 }}>{q.sample}</div></details>}
            {q.part === 2 && q.description && <details><summary>사진 설명 보기</summary><div className="transcript" style={{ marginTop: 8 }}>{q.description}</div></details>}
          </div>
        );
      })}
    </div>
  );
}
