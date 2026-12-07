import { useState } from 'react';
import { api } from '../lib/api.js';
import CompareView from './CompareView.jsx';
import { Pts, PART_NAMES, GraderBadge, EstimateBig } from './ui.jsx';
import { estimateItems } from '../lib/scoring.js';

// 채점 결과: 문항별 0~3점 + 예상 점수
export default function ResultView({ items, questions = [], audios = [], grader, studentId, review, onReview }) {
  const [added, setAdded] = useState({});
  const est = estimateItems(items);
  const addWord = async (word) => {
    try {
      await api.post('/api/weak-words', { word, studentId, note: 'Part 1 발음 체크에서 추가' });
      setAdded((a) => ({ ...a, [word.toLowerCase()]: true }));
    } catch (e) { alert(e.message); }
  };

  return (
    <div className="runner">
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <EstimateBig est={est} label={items.length > 3 ? '예상 점수' : '이 답변 수준의 예상 점수'} />
          <div className="row"><GraderBadge grader={grader} />{items.some((x) => typeof x.teacher === 'number') && <span className="badge b-teacher">강사 채점 반영</span>}</div>
        </div>
        <p className="muted small" style={{ marginTop: 12 }}>
          문항별 3점 만점으로 채점하고, 실제 시험 구성(Q11 가중치 포함)으로 200점 환산했어요.
          {grader === 'ai' ? ' AI가 받아쓴 답변을 기준으로 채점했어요.' : ' 음성 인식 결과를 기준으로 한 자체 채점이라 참고용입니다.'} 강사가 점수를 수정하면 그 점수가 반영됩니다.
        </p>
      </div>

      {items.map((it, i) => {
        const q = questions[i] || {};
        const final = typeof it.teacher === 'number' ? it.teacher : it.auto;
        return (
          <div className="result-q" key={i}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div className="row">
                <span className="qno">Q{it.no}</span>
                <b>Part {it.part} · {PART_NAMES[it.part]}</b>
              </div>
              <div className="row">
                <Pts score={final} /> <b>{final} / 3</b>
                {typeof it.teacher === 'number' && <span className="muted small">(자동 {it.auto})</span>}
              </div>
            </div>
            {(q.question || it.prompt) && it.part !== 1 && <p className="muted small">{q.question || it.prompt}</p>}
            {audios[i] && <audio controls src={audios[i]} />}

            {it.part === 1 && it.compare
              ? <CompareView cmp={it.compare} mistakes={it.mistakes} onAddWord={studentId !== false ? addWord : null} added={added} />
              : <div className="transcript">{it.transcript || <span className="muted">(인식된 답변 없음)</span>}</div>}

            {it.reasons?.length > 0 && <ul className="reasons">{it.reasons.map((r, k) => <li key={k}>{r}</li>)}</ul>}

            {it.ai && (
              <div className="ai-box">
                <b>🤖 AI 피드백</b>
                <span>{it.ai.feedback}</span>
                {it.ai.corrections?.filter((c) => c.wrong || c.better).map((c, k) => (
                  <span className="fix" key={k}><s>{c.wrong}</s> → <b>{c.better}</b></span>
                ))}
                {it.ai.better && <details><summary>AI 개선 답안 보기</summary><div className="sample" style={{ marginTop: 8 }}>{it.ai.better}</div></details>}
              </div>
            )}

            {q.sample && <details><summary>모범 답안 보기</summary><div className="sample" style={{ marginTop: 8 }}>{q.sample}</div></details>}
            {q.part === 2 && q.description && <details><summary>사진 설명 보기</summary><div className="transcript" style={{ marginTop: 8 }}>{q.description}</div></details>}

            {review && (
              <div className="row">
                <span className="small muted">강사 점수</span>
                <select value={review.scores[i] ?? ''} onChange={(e) => onReview({ ...review, scores: { ...review.scores, [i]: e.target.value === '' ? '' : Number(e.target.value) } })}>
                  <option value="">자동 점수 사용 ({it.auto})</option>
                  {[0, 1, 2, 3].map((v) => <option key={v} value={v}>{v}점</option>)}
                </select>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
