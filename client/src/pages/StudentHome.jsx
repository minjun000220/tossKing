import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useData } from '../lib/useData.js';
import ProgressView from '../components/ProgressView.jsx';
import { Loading } from '../components/ui.jsx';
import { useAuth } from '../App.jsx';

const STATUS = { pending: '수락 대기 중', rejected: '거절됨', accepted: '연결됨' };

export default function StudentHome() {
  const { user } = useAuth();
  const [links, setLinks] = useState(null);
  const [form, setForm] = useState({ teacherUsername: '', message: '' });
  const [msg, setMsg] = useState(null);
  const prog = useData('/api/progress/me');

  const load = () => api.get('/api/links').then((d) => setLinks(d.links));
  useEffect(() => { load(); }, []);

  const send = async (e) => {
    e.preventDefault();
    setMsg(null);
    try {
      await api.post('/api/links', form);
      setMsg({ ok: true, text: '요청을 보냈어요. 강사가 수락하고 자료를 공개하면 연습할 수 있어요.' });
      setForm({ teacherUsername: '', message: '' });
      load();
    } catch (err) { setMsg({ ok: false, text: err.message }); }
  };
  const addWord = async (word) => { await api.post('/api/weak-words', { word }); alert(`"${word}"를 약점 단어에 추가했어요.`); };

  if (!links || !prog.data) return <Loading />;
  const accepted = links.filter((l) => l.status === 'accepted');

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>안녕하세요, {user.name}님 👋</h1>
          <p className="muted">{accepted.length ? `${accepted.map((l) => `${l.other_name} 선생님`).join(', ')}과 연결되어 있어요.` : '강사와 연결하면 진도에 맞춰 자료가 공개돼요.'}</p>
        </div>
        <div className="row">
          <Link className="btn primary" to="/mocks">모의고사</Link>
          <Link className="btn soft" to="/practice">파트별 연습</Link>
          <Link className="btn soft" to="/words">발음 연습</Link>
        </div>
      </div>

      {!accepted.length && (
        <div className="lock-note">🔒 아직 연결된 강사가 없어요. 아래에서 강사 아이디로 요청을 보내 주세요.</div>
      )}

      <ProgressView p={prog.data} onAddWord={addWord} />

      <form className="card connect" onSubmit={send}>
        <h3>강사에게 연결 요청</h3>
        <div className="row">
          <input placeholder="강사 아이디" value={form.teacherUsername} onChange={(e) => setForm({ ...form, teacherUsername: e.target.value })} required />
          <input className="grow" placeholder="한마디 (선택) 예: 다음 달 시험, 목표 IH!" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          <button className="btn primary">요청 보내기</button>
        </div>
        {msg && <p className={msg.ok ? 'success' : 'error'}>{msg.text}</p>}
        {links.length > 0 && (
          <div style={{ marginTop: 12 }}>
            {links.map((l) => (
              <div className="request" key={l.id}>
                <div className="avatar teacher">{l.other_name[0]}</div>
                <div className="grow"><b>{l.other_name}</b> <span className="muted">@{l.other_username}</span></div>
                <span className={`status ${l.status}`}>{STATUS[l.status]}</span>
                <button type="button" className="btn ghost sm" onClick={() => confirm(l.status === 'accepted' ? '이 강사와 연결을 끊을까요?' : '요청을 취소할까요?') && api.del(`/api/links/${l.id}`).then(load)}>
                  {l.status === 'accepted' ? '연결 끊기' : '취소'}
                </button>
              </div>
            ))}
          </div>
        )}
      </form>
    </div>
  );
}
