import { speak } from '../lib/speech.js';

// Part 1 발음 체크 결과: 단어별로 색칠하고, 다르게 들린 단어는 무엇으로 들렸는지 표시
export default function CompareView({ cmp, mistakes = [], onAddWord, added = {} }) {
  if (!cmp) return null;
  return (
    <div className="runner">
      <div className="legend">
        <span><i style={{ background: '#2b8a3e' }} />맞게 읽음</span>
        <span><i style={{ background: '#ffc9c9' }} />다르게 들림 (위 작은 글씨 = 들린 말)</span>
        <span><i style={{ background: '#ced4da' }} />빠뜨림 / 인식 안 됨</span>
      </div>
      <div className="cmp">
        {cmp.words.map((w, i) => (
          <span key={i}>
            <span className={`s-${w.s === 'korean' ? 'ok' : w.s}`} onClick={() => w.s === 'unclear' && speak(w.t.replace(/[^A-Za-z' -]/g, ''), { rate: 0.8 })} title={w.s === 'unclear' ? `"${w.h}"(으)로 들렸어요 · 클릭하면 모범 발음` : ''}>
              {w.t}{w.s === 'unclear' && w.h && <sup>{w.h}</sup>}
            </span>{' '}
          </span>
        ))}
      </div>
      {mistakes.length > 0 && (
        <div className="card" style={{ padding: 16 }}>
          <h3 style={{ marginBottom: 6 }}>🔎 발음 피드백 ({mistakes.length})</h3>
          {mistakes.map((m, i) => (
            <div className="mistake" key={i}>
              <div>
                <span className="w">{m.word}</span>{' '}
                {m.type === 'unclear' ? <span className="h">→ “{m.heard}”(으)로 들림</span> : <span className="muted">→ 빠뜨림</span>}
              </div>
              <div className="row">
                <button className="btn soft xs" onClick={() => speak(m.word, { rate: 0.75 })}>🔊 모범 발음</button>
                {onAddWord && <button className="btn ghost xs" disabled={added[m.word.toLowerCase()]} onClick={() => onAddWord(m.word)}>{added[m.word.toLowerCase()] ? '추가됨 ✓' : '+ 약점 단어'}</button>}
              </div>
              <div className="tip">💡 {m.tip}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
