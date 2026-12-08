import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { Loading, fmtDate } from '../components/ui.jsx';

// 최고 관리자: 강사 가입 승인, 모든 강사와 그 학생 보기, 계정 삭제
export default function AdminHome() {
  const [d, setD] = useState(null);
  const [tab, setTab] = useState('teachers');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState({});
  const [pw, setPw] = useState({ current: '', password: '' });
  const [pwMsg, setPwMsg] = useState('');

  const load = () => api.get('/api/admin/overview').then(setD).catch((e) => alert(e.message));
  useEffect(() => { load(); }, []);
  if (!d) return <Loading />;

  const approve = async (u) => { await api.post(`/api/admin/users/${u.id}/approve`); load(); };
  const remove = async (u, what = '계정') => {
    const role = u.role === 'teacher' ? '강사' : '학생';
    if (!confirm(`${role} ${u.name} (@${u.username}) ${what}을 삭제할까요?\n연습 기록, 연결, 템플릿 등 모든 데이터가 함께 지워지고 되돌릴 수 없어요.`)) return;
    await api.del(`/api/admin/users/${u.id}`);
    load();
  };
  const changePw = async (e) => {
    e.preventDefault();
    setPwMsg('');
    try { await api.post('/api/auth/password', pw); setPw({ current: '', password: '' }); setPwMsg('✓ 비밀번호를 바꿨어요.'); } catch (err) { setPwMsg(err.message); }
  };

  const match = (u) => !q || u.name.includes(q) || u.username.toLowerCase().includes(q.toLowerCase());
  const teachers = d.teachers.filter((t) => match(t) || t.students.some(match));
  const students = d.students.filter(match);
  const Who = ({ u }) => <><b>{u.name}</b> <span className="muted">@{u.username}</span></>;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>관리자</h1>
          <p className="muted">강사 가입 승인, 모든 강사와 학생 관리. 강사 {d.teachers.length}명 · 학생 {d.students.length}명</p>
        </div>
      </div>

      <section className="card requests">
        <h3>강사 가입 승인 대기 <span className="count">{d.pending.length}</span></h3>
        {d.pending.length === 0 && <p className="muted small">대기 중인 강사가 없어요.</p>}
        {d.pending.map((u) => (
          <div className="request" key={u.id}>
            <div className="avatar">{u.name[0]}</div>
            <div className="grow"><Who u={u} /> <span className="muted small">· 신청 {fmtDate(u.created_at)}</span></div>
            <button className="btn primary sm" onClick={() => approve(u)}>승인</button>
            <button className="btn ghost sm" onClick={() => remove(u, '가입 신청')}>거절</button>
          </div>
        ))}
      </section>

      <div className="toolbar">
        <div className="chips">
          <button className={tab === 'teachers' ? 'on' : ''} onClick={() => setTab('teachers')}>강사별 보기</button>
          <button className={tab === 'students' ? 'on' : ''} onClick={() => setTab('students')}>학생 전체</button>
        </div>
        <input className="search" placeholder="이름 / 아이디 검색" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {tab === 'teachers' ? (
        <div className="runner">
          {teachers.length === 0 && <div className="card empty"><p>강사가 없어요.</p></div>}
          {teachers.map((t) => {
            const accepted = t.students.filter((s) => s.link_status === 'accepted');
            const waiting = t.students.filter((s) => s.link_status === 'pending');
            const isOpen = open[t.id] ?? !!q;
            return (
              <section className="card admin-teacher" key={t.id}>
                <div className="admin-row">
                  <button className="admin-toggle" onClick={() => setOpen({ ...open, [t.id]: !isOpen })}>{isOpen ? '▾' : '▸'}</button>
                  <div className="avatar">{t.name[0]}</div>
                  <div className="grow">
                    <Who u={t} />
                    <div className="muted small">학생 {accepted.length}명{waiting.length ? ` · 연결 대기 ${waiting.length}` : ''} · 가입 {fmtDate(t.created_at)}</div>
                  </div>
                  <button className="btn ghost xs danger" onClick={() => remove(t)}>강사 삭제</button>
                </div>
                {isOpen && (
                  <div className="admin-students">
                    {t.students.length === 0 && <p className="muted small">연결된 학생이 없어요.</p>}
                    {t.students.map((s) => (
                      <div className="admin-row sub" key={s.id}>
                        <div className="avatar sm">{s.name[0]}</div>
                        <div className="grow">
                          <Link to={`/students/${s.id}`}><Who u={s} /></Link>
                          {s.link_status === 'pending' && <span className="badge">연결 대기</span>}
                          <div className="muted small">연습 {s.attempt_count}회{s.last_at ? ` · 최근 ${fmtDate(s.last_at)}` : ''}</div>
                        </div>
                        <Link className="btn soft xs" to={`/students/${s.id}`}>진행 상황</Link>
                        <button className="btn ghost xs danger" onClick={() => remove(s)}>학생 삭제</button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <section className="card">
          {students.length === 0 && <p className="muted small">학생이 없어요.</p>}
          {students.map((s) => (
            <div className="admin-row sub" key={s.id}>
              <div className="avatar sm">{s.name[0]}</div>
              <div className="grow">
                <Link to={`/students/${s.id}`}><Who u={s} /></Link>
                <div className="muted small">
                  {s.teachers.length ? s.teachers.map((t) => `${t.name}(@${t.username})${t.status === 'pending' ? ' 대기' : ''}`).join(', ') : '담당 강사 없음'}
                  {' · '}연습 {s.attempt_count}회 · 가입 {fmtDate(s.created_at)}
                </div>
              </div>
              <Link className="btn soft xs" to={`/students/${s.id}`}>진행 상황</Link>
              <button className="btn ghost xs danger" onClick={() => remove(s)}>삭제</button>
            </div>
          ))}
        </section>
      )}

      <section className="card" style={{ maxWidth: 420 }}>
        <h3>관리자 비밀번호 변경</h3>
        <form className="runner" style={{ gap: 8, marginTop: 8 }} onSubmit={changePw}>
          <input type="password" placeholder="현재 비밀번호" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" required />
          <input type="password" placeholder="새 비밀번호 (6자 이상)" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} autoComplete="new-password" required />
          <button className="btn primary sm">변경</button>
          {pwMsg && <p className="small">{pwMsg}</p>}
        </form>
      </section>
    </div>
  );
}
