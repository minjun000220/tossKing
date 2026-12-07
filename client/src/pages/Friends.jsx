import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useData } from '../lib/useData.js';
import { Loading } from '../components/ui.jsx';
import { useAuth } from '../App.jsx';

export default function Friends() {
  const { user } = useAuth();
  const { data, reload } = useData('/api/friends');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState(null);
  if (user.role !== 'student') return <div className="page"><p className="muted">친구 기능은 학생 전용이에요.</p></div>;
  if (!data) return <Loading />;
  const friends = data.friends.filter((f) => f.status === 'accepted');
  const incoming = data.friends.filter((f) => f.status === 'pending' && f.direction === 'in');
  const outgoing = data.friends.filter((f) => f.status === 'pending' && f.direction === 'out');

  const add = async (e) => {
    e.preventDefault();
    setMsg(null);
    try {
      const r = await api.post('/api/friends', { username: name });
      setMsg({ ok: true, text: r.accepted ? '친구가 되었어요!' : '친구 요청을 보냈어요.' });
      setName('');
      reload();
    } catch (err) { setMsg({ ok: false, text: err.message }); }
  };

  return (
    <div className="page narrow">
      <div className="page-head">
        <div><h1>친구</h1><p className="muted">친구가 되면 서로의 예상 점수·연습량·최근 기록을 볼 수 있어요. (내 아이디: <b>{user.username}</b>)</p></div>
      </div>
      <form className="card connect" onSubmit={add}>
        <h3>친구 추가</h3>
        <div className="row">
          <input className="grow" placeholder="친구의 학생 아이디" value={name} onChange={(e) => setName(e.target.value)} required />
          <button className="btn primary">요청 보내기</button>
        </div>
        {msg && <p className={msg.ok ? 'success' : 'error'}>{msg.text}</p>}
      </form>

      {incoming.length > 0 && (
        <section className="card requests">
          <h3>받은 요청 <span className="count">{incoming.length}</span></h3>
          {incoming.map((f) => (
            <div className="request" key={f.id}>
              <div className="avatar">{f.other_name[0]}</div>
              <div className="grow"><b>{f.other_name}</b> <span className="muted">@{f.other_username}</span></div>
              <button className="btn primary sm" onClick={() => api.post(`/api/friends/${f.id}/accept`).then(reload)}>수락</button>
              <button className="btn ghost sm" onClick={() => api.del(`/api/friends/${f.id}`).then(reload)}>거절</button>
            </div>
          ))}
        </section>
      )}

      <section className="card">
        <h3 style={{ marginBottom: 6 }}>내 친구 ({friends.length})</h3>
        {!friends.length && <p className="muted small">아직 친구가 없어요.</p>}
        {friends.map((f) => (
          <div className="request" key={f.id}>
            <div className="avatar">{f.other_name[0]}</div>
            <div className="grow"><b>{f.other_name}</b> <span className="muted">@{f.other_username}</span></div>
            <Link className="btn soft sm" to={`/progress/${f.other_id}`}>진행 상황 보기</Link>
            <button className="btn ghost sm" onClick={() => confirm('친구를 끊을까요?') && api.del(`/api/friends/${f.id}`).then(reload)}>삭제</button>
          </div>
        ))}
        {outgoing.map((f) => (
          <div className="request" key={f.id}>
            <div className="avatar">{f.other_name[0]}</div>
            <div className="grow"><b>{f.other_name}</b> <span className="muted">@{f.other_username}</span></div>
            <span className="status pending">수락 대기 중</span>
            <button className="btn ghost sm" onClick={() => api.del(`/api/friends/${f.id}`).then(reload)}>취소</button>
          </div>
        ))}
      </section>
    </div>
  );
}
