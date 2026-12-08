import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useData } from '../lib/useData.js';
import ProgressView from '../components/ProgressView.jsx';
import { Loading, fmtDate, Pts } from '../components/ui.jsx';
import { useAuth } from '../App.jsx';

export default function StudentDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const prog = useData(`/api/progress/${id}`);
  const weak = useData(`/api/weak-words?student=${id}`);
  const [word, setWord] = useState('');
  const [note, setNote] = useState('');

  if (prog.error) return <div className="page"><p className="error">{prog.error.message}</p></div>;
  if (!prog.data || !weak.data) return <Loading />;
  const p = prog.data;

  const add = async (w, n = note) => {
    await api.post('/api/weak-words', { studentId: Number(id), word: w, note: n });
    setWord(''); setNote('');
    weak.reload();
  };

  return (
    <div className="page">
      <Link className="back" to="/">{user.admin ? '← 관리자' : '← 내 학생'}</Link>
      <div className="page-head">
        <div><h1>{p.user.name} <small className="muted" style={{ fontSize: 15 }}>@{p.user.username}</small></h1><p className="muted">공개된 자료 {p.released}개</p></div>
      </div>
      <ProgressView p={p} onAddWord={(w) => add(w, 'Part 1 자주 틀린 단어')} />

      <div className="two-col" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
        <section className="card">
          <h3 style={{ marginBottom: 6 }}>모의고사 기록 ({p.mocks.length})</h3>
          {!p.mocks.length && <p className="muted small">아직 응시하지 않았어요.</p>}
          <div className="list">
            {p.mocks.map((m) => (
              <Link className="list-row" key={m.id} to={`/attempts/${m.id}`}>
                <span className="grow">{m.title}</span>
                {m.reviewed ? <span className="badge b-teacher">채점함</span> : <span className="badge b-auto">검토 전</span>}
                <Pts score={m.score} /><b>{m.est ?? '—'}점</b>
                <span className="muted small">{fmtDate(m.created_at)}</span>
              </Link>
            ))}
          </div>
        </section>
        <section className="card">
          <h3 style={{ marginBottom: 6 }}>약점 단어 ({weak.data.words.length})</h3>
          <p className="muted small" style={{ marginBottom: 10 }}>여기 추가한 단어는 학생의 “발음 연습 › 내 약점 단어”에 나타나요. 쉼표로 여러 개 입력.</p>
          <form className="row" onSubmit={(e) => { e.preventDefault(); word.trim() && add(word); }}>
            <input className="grow" value={word} onChange={(e) => setWord(e.target.value)} placeholder="단어 (예: rural, comfortable)" />
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="메모 (선택)" />
            <button className="btn primary sm">추가</button>
          </form>
          <div className="wchips" style={{ marginTop: 12 }}>
            {weak.data.words.map((w) => (
              <span className="wchip" key={w.id} title={w.note}>{w.word}<button className="x" onClick={() => api.del(`/api/weak-words/${w.id}`).then(weak.reload)}>×</button></span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
