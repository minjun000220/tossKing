import { useState } from 'react';
import { api } from '../lib/api.js';
import { useData } from '../lib/useData.js';
import { speak, recognizeOnce, srSupported, srHelp, useServerSTT } from '../lib/speech.js';
import { pronTip, sameWord } from '../lib/compare.js';
import { Loading } from '../components/ui.jsx';
import { useAuth } from '../App.jsx';

export default function Words() {
  const { user, config } = useAuth();
  const server = useServerSTT(config);
  const { data, reload } = useData('/api/words');
  const [sel, setSel] = useState(null);
  const [idx, setIdx] = useState(0);
  const [state, setState] = useState(null);
  const [newWord, setNewWord] = useState('');

  if (!data) return <Loading />;
  const weakList = data.weak.map((w) => ({ word: w.word, tip: w.note, id: w.id, by: w.added_by_role === 'teacher' ? `${w.added_by_name} 선생님` : '내가 추가' }));
  const open = data.units.filter((u) => !u.locked);
  const current = sel === 'weak' ? { id: 'weak', title: '⭐ 내 약점 단어', desc: '강사가 추가했거나 내가 추가한 단어예요.', words: weakList }
    : open.find((u) => u.id === sel) || (weakList.length && user.role === 'student' ? { id: 'weak', title: '⭐ 내 약점 단어', desc: '강사가 추가했거나 내가 추가한 단어예요.', words: weakList } : open[0]);
  const words = current?.words || [];
  const w = words[Math.min(idx, words.length - 1)];
  const stat = (x) => data.wordStats[x.toLowerCase()];

  const choose = (id) => { setSel(id); setIdx(0); setState(null); };
  const pick = (i) => { setIdx(i); setState(null); };

  const say = async () => {
    setState({ listening: true });
    const alts = await recognizeOnce({ server });
    if (!alts) return setState({ error: srHelp('not-allowed') });
    const heard = alts[0] || '';
    // 1순위로 인식된 말만 정답으로 인정 (후보까지 보면 rice/lice 를 구분 못 함)
    const ok = sameWord(heard, w.word) || heard.toLowerCase().split(/\s+/).some((t) => sameWord(t, w.word));
    setState({ heard, ok, alts, tip: ok ? null : pronTip(w.word, heard) });
    api.post('/api/attempts', { kind: 'word', itemKey: w.word, ok, data: { heard } }).then(reload).catch(() => {});
  };

  const addWeak = async (e) => {
    e.preventDefault();
    if (!newWord.trim()) return;
    await api.post('/api/weak-words', { word: newWord });
    setNewWord('');
    reload();
  };
  const delWeak = async (id) => { await api.del(`/api/weak-words/${id}`); reload(); };

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>발음 연습</h1><p className="muted">어려운 단어를 듣고 따라 말하면, 컴퓨터가 무엇으로 들었는지 알려 줘요.</p></div>
      </div>
      {!srSupported && !server && <div className="lock-note">이 브라우저는 음성 인식을 지원하지 않아요. 크롬(Chrome) 또는 엣지에서 열어 주세요.</div>}

      <div className="chips">
        {user.role === 'student' && <button className={current?.id === 'weak' ? 'on' : ''} onClick={() => choose('weak')}>⭐ 내 약점 단어 ({weakList.length})</button>}
        {data.units.map((u) => (
          <button key={u.id} className={current?.id === u.id ? 'on' : ''} disabled={u.locked} onClick={() => choose(u.id)} title={u.locked ? '강사 공개 전' : u.desc}>
            {u.locked ? '🔒 ' : ''}{u.title}
          </button>
        ))}
      </div>

      {current ? (
        <div className="two-col">
          <div className="runner">
            <p className="muted">{current.desc}</p>
            {w ? (
              <div className="card word-card">
                <span className="muted small">{Math.min(idx, words.length - 1) + 1} / {words.length}{w.by ? ` · ${w.by}` : ''}</span>
                <div className="word">{w.word}</div>
                {w.stress && <div className="stress">{w.stress}</div>}
                {w.ko && <div className="ko">{w.ko}</div>}
                {w.tip && <div className="muted small">💡 {w.tip}</div>}
                <div className="row">
                  <button className="btn soft" onClick={() => speak(w.word)}>🔊 듣기</button>
                  <button className="btn soft" onClick={() => speak(w.word, { rate: 0.55 })}>🐢 천천히</button>
                  <button className="btn primary" onClick={say} disabled={(!srSupported && !server) || state?.listening}>{state?.listening ? '듣는 중…' : '🎙️ 말하기'}</button>
                </div>
                {state?.error && <p className="error">{state.error}</p>}
                {state && 'ok' in state && (
                  <>
                    <div className={`verdict ${state.ok ? 'ok' : 'no'}`}>{state.ok ? '정확해요! ✓' : `“${state.heard || '(인식 안 됨)'}”(으)로 들렸어요`}</div>
                    {state.tip && <p className="small">💡 {state.tip}</p>}
                    {!state.ok && state.alts.length > 1 && <p className="muted small">다른 후보: {state.alts.slice(1).join(', ')}</p>}
                  </>
                )}
                <div className="row">
                  <button className="btn ghost sm" disabled={idx === 0} onClick={() => pick(idx - 1)}>← 이전</button>
                  <button className="btn ghost sm" disabled={idx >= words.length - 1} onClick={() => pick(idx + 1)}>다음 →</button>
                </div>
              </div>
            ) : <div className="card empty">아직 단어가 없어요.</div>}
            <div className="wchips">
              {words.map((x, i) => {
                const s = stat(x.word);
                return (
                  <span key={x.word + i} className={`wchip ${i === idx ? 'on' : s ? (s.last ? 'good' : 'bad') : ''}`} onClick={() => pick(i)} style={{ cursor: 'pointer' }}>
                    {x.word}{s && <small>{s.ok}/{s.tries}</small>}
                    {x.id && <button className="x" onClick={(e) => { e.stopPropagation(); confirm(`"${x.word}"를 목록에서 뺄까요?`) && delWeak(x.id); }}>×</button>}
                  </span>
                );
              })}
            </div>
          </div>
          {user.role === 'student' && (
            <aside className="side">
              <form className="card" onSubmit={addWeak}>
                <h3 style={{ marginBottom: 8 }}>약점 단어 추가</h3>
                <p className="muted small" style={{ marginBottom: 8 }}>쉼표로 여러 개 입력할 수 있어요. 강사님도 내 약점 단어를 추가해 줄 수 있어요.</p>
                <div className="row"><input className="grow" value={newWord} onChange={(e) => setNewWord(e.target.value)} placeholder="예: schedule, rural" /><button className="btn primary sm">추가</button></div>
              </form>
            </aside>
          )}
        </div>
      ) : <div className="lock-note">🔒 아직 공개된 단원이 없어요. 강사가 공개하면 여기서 연습할 수 있어요.</div>}
    </div>
  );
}
