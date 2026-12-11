import { Link } from 'react-router-dom';
import { EstimateBig, PART_NAMES, fmtDate, Pts } from './ui.jsx';
import { maxOf, attemptMax, fmt1 } from '@shared/score.js';

export default function ProgressView({ p, linkAttempts = true, onAddWord }) {
  const pr = p.practice || {};
  return (
    <div className="runner">
      <div className="kpis">
        <div className="kpi hero">
          <span>예상 점수</span>
          <b>{p.estimate ? `${p.estimate.score}점 · ${p.estimate.grade}` : '—'}</b>
          <small>{p.estimate ? (p.estimate.partial ? '일부 파트 기록만 반영' : '최근 답변 기준') : '연습하면 계산돼요'}</small>
        </div>
        <div className="kpi"><span>모의고사</span><b>{p.mockDone}<small> 회 완료</small></b><small>최고 {p.bestMock ?? '—'}점</small></div>
        <div className="kpi"><span>파트별 연습</span><b>{Object.values(pr).reduce((s, x) => s + x.done, 0)}<small> 문제</small></b><small>총 {Object.values(pr).reduce((s, x) => s + x.count, 0)}회 응시</small></div>
        <div className="kpi"><span>단어 발음</span><b>{p.words.tries ? Math.round((p.words.ok / p.words.tries) * 100) : 0}<small>%</small></b><small>{p.words.tries}회 시도</small></div>
        <div className="kpi"><span>학습한 날</span><b>{p.activeDays}<small> 일</small></b><small>공개된 자료 {p.released ?? 0}개</small></div>
      </div>

      <div className="two-col" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
        <section className="card">
          <h3 style={{ marginBottom: 14 }}>파트별 평균 (Part 5 는 5점 만점, 나머지 3점 만점)</h3>
          <div className="bars">
            {[1, 2, 3, 4, 5].map((n) => (
              <div className="bar-row" key={n}>
                <span>P{n} {PART_NAMES[n]}</span>
                <div className="track"><i style={{ width: `${((p.partAvg[n] || 0) / maxOf(n)) * 100}%` }} /></div>
                <b>{p.partAvg[n] != null ? `${fmt1(p.partAvg[n])}/${maxOf(n)}` : '—'}</b>
              </div>
            ))}
          </div>
          {p.estimate && <div style={{ marginTop: 18 }}><EstimateBig est={p.estimate} /></div>}
        </section>

        <section className="card">
          <h3 style={{ marginBottom: 8 }}>최근 기록</h3>
          {!p.recent.length && <p className="muted small">아직 기록이 없어요.</p>}
          <div className="list">
            {p.recent.map((a) => {
              const inner = (
                <>
                  <span className={`badge ${a.kind === 'mock' ? 'd-hard' : 'd-medium'}`}>{a.kind === 'mock' ? '모의고사' : `P${a.part}`}</span>
                  <span className="grow ellipsis">{a.title || a.item_key}</span>
                  {a.reviewed && <span className="badge b-teacher">강사</span>}
                  <Pts score={a.score} max={attemptMax(a)} />
                  <b style={{ minWidth: 48, textAlign: 'right' }}>{a.est ?? '—'}</b>
                  <span className="muted small" style={{ minWidth: 80, textAlign: 'right' }}>{fmtDate(a.created_at)}</span>
                </>
              );
              return linkAttempts ? <Link className="list-row" to={`/attempts/${a.id}`} key={a.id}>{inner}</Link> : <div className="list-row" key={a.id}>{inner}</div>;
            })}
          </div>
        </section>
      </div>

      {p.topMistakes?.length > 0 && (
        <section className="card">
          <h3 style={{ marginBottom: 10 }}>Part 1에서 자주 틀린 단어</h3>
          <div className="wchips">
            {p.topMistakes.map((m) => (
              <span className="wchip bad" key={m.word} title={m.heard.length ? `들린 말: ${m.heard.join(', ')}` : ''}>
                {m.word} <small className="muted">×{m.count}{m.heard[0] ? ` → ${m.heard[0]}` : ''}</small>
                {onAddWord && <button className="x" title="약점 단어에 추가" onClick={() => onAddWord(m.word)}>＋</button>}
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
