import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../App.jsx';
import { Loading, fmtDate } from '../components/ui.jsx';

export default function TeacherHome() {
  const { user, config } = useAuth();
  const [links, setLinks] = useState(null);
  const [q, setQ] = useState('');
  const [copied, setCopied] = useState(false);

  const load = () => api.get('/api/links').then((d) => setLinks(d.links));
  useEffect(() => { load(); }, []);

  const act = async (id, action) => {
    if (action === 'remove' && !confirm('이 학생과의 연결을 끊을까요? 이 학생에게만 공개한 자료 설정도 지워집니다.')) return;
    if (action === 'remove') await api.del(`/api/links/${id}`);
    else await api.post(`/api/links/${id}/${action}`);
    load();
  };
  const copyId = () => { navigator.clipboard?.writeText(user.username); setCopied(true); setTimeout(() => setCopied(false), 1500); };

  if (!links) return <Loading />;
  const pending = links.filter((l) => l.status === 'pending');
  const students = links.filter((l) => l.status === 'accepted')
    .filter((l) => !q || l.other_name.includes(q) || l.other_username.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>내 학생</h1>
          <p className="muted">학생이 내 아이디로 요청을 보내면 수락하고, <Link to="/release">자료 공개</Link>에서 진도에 맞게 열어 주세요.</p>
        </div>
        <button className="share-id" onClick={copyId} title="복사">
          <span>내 강사 아이디</span><b>{user.username}</b><em>{copied ? '복사됨 ✓' : '복사'}</em>
        </button>
      </div>

      <div className="lock-note" style={config.aiGrading ? { background: '#f8f6ff', borderColor: '#e5dbff' } : {}}>
        {config.aiGrading ? `🤖 AI 채점이 켜져 있어요 (${config.model}).` : '⚙️ 지금은 자체 채점을 사용 중이에요. 서버 환경 변수에 OPENAI_API_KEY 를 넣으면 AI 채점으로 바뀝니다.'}
        {' '}학생 기록에서 문항별 점수를 직접 고치고 피드백을 남길 수 있어요.
      </div>

      {pending.length > 0 && (
        <section className="card requests">
          <h3>새 연결 요청 <span className="count">{pending.length}</span></h3>
          {pending.map((l) => (
            <div className="request" key={l.id}>
              <div className="avatar">{l.other_name[0]}</div>
              <div className="grow">
                <b>{l.other_name}</b> <span className="muted">@{l.other_username}</span>
                {l.message && <p className="req-msg">“{l.message}”</p>}
              </div>
              <button className="btn primary sm" onClick={() => act(l.id, 'accept')}>수락</button>
              <button className="btn ghost sm" onClick={() => act(l.id, 'reject')}>거절</button>
            </div>
          ))}
        </section>
      )}

      <div className="toolbar">
        <input className="search" placeholder="학생 검색" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="muted small">{students.length}명</span>
      </div>

      {students.length === 0 ? (
        <div className="card empty">
          <img src="/logo.svg" width="56" alt="" />
          <p>아직 연결된 학생이 없어요. 학생에게 내 아이디 <b>{user.username}</b>를 알려 주세요.</p>
        </div>
      ) : (
        <div className="grid">
          {students.map((l) => (
            <div className="student-card" key={l.id}>
              <Link to={`/students/${l.other_id}`} className="student-main">
                <div className="avatar lg">{l.other_name[0]}</div>
                <div><h3>{l.other_name}</h3><span className="muted">@{l.other_username}</span></div>
              </Link>
              <div className="stats" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <div><b>{l.attempt_count}</b><span>응시 기록</span></div>
                <div><b style={{ fontSize: 13 }}>{l.last_at ? fmtDate(l.last_at) : '—'}</b><span>최근 학습</span></div>
              </div>
              <div className="card-actions">
                <Link className="btn primary sm" to={`/students/${l.other_id}`}>진행 상황</Link>
                <Link className="btn soft sm" to={`/release?link=${l.id}`}>개별 공개</Link>
                <button className="btn ghost sm danger" onClick={() => act(l.id, 'remove')}>연결 끊기</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
