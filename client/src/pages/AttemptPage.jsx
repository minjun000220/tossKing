import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import ResultView from '../components/ResultView.jsx';
import { Loading, fmtDate } from '../components/ui.jsx';

export default function AttemptPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [review, setReview] = useState(null);
  const [saved, setSaved] = useState('');

  const load = () => api.get(`/api/attempts/${id}`).then((r) => {
    setD(r);
    if (r.canReview) {
      const scores = {};
      (r.attempt.data.items || []).forEach((x, i) => { if (typeof x.teacher === 'number') scores[i] = x.teacher; });
      setReview({ scores, feedback: r.attempt.feedback || '' });
    }
  }).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [id]);

  if (err) return <div className="page narrow"><p className="error">{err}</p></div>;
  if (!d) return <Loading />;
  const a = d.attempt;
  const items = a.data.items || [];
  // 강사가 고치는 중인 점수를 미리 반영해서 보여 준다
  const shown = review ? items.map((x, i) => {
    const v = review.scores[i];
    const { teacher, ...rest } = x;
    return v === undefined || v === '' ? rest : { ...rest, teacher: v };
  }) : items;

  const save = async () => {
    await api.put(`/api/attempts/${id}/review`, review);
    setSaved('저장했어요 ✓');
    setTimeout(() => setSaved(''), 2000);
    load();
  };

  return (
    <div className="page narrow">
      <button className="back" style={{ border: 0, background: 'none', padding: 0, textAlign: 'left' }} onClick={() => nav(-1)}>← 뒤로</button>
      <div className="page-head">
        <div>
          <h1>{a.title || a.item_key}</h1>
          <p className="muted">{d.owner.name} · {fmtDate(a.created_at)} · {a.data.mode === 'exam' ? '실전 모드' : '연습 모드'}</p>
        </div>
      </div>
      {a.feedback && !review && <div className="card"><h3>👩‍🏫 선생님 피드백</h3><p style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{a.feedback}</p></div>}
      <ResultView items={shown} grader={a.data.grader} studentId={d.canReview ? d.owner.id : undefined} review={review} onReview={setReview} />
      {review && (
        <div className="card runner">
          <h3>강사 채점 · 피드백</h3>
          <textarea rows={4} value={review.feedback} onChange={(e) => setReview({ ...review, feedback: e.target.value })} placeholder="학생에게 남길 피드백" />
          <div className="row end">{saved && <span className="success">{saved}</span>}<button className="btn primary" onClick={save}>점수·피드백 저장</button></div>
        </div>
      )}
      <div className="row end"><button className="btn ghost sm danger" onClick={async () => { if (confirm('이 기록을 삭제할까요?')) { await api.del(`/api/attempts/${id}`); nav(-1); } }}>기록 삭제</button></div>
    </div>
  );
}
