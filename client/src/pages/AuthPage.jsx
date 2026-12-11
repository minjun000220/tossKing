import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../App.jsx';
import InstallApp from '../components/InstallApp.jsx';
import Logo from '../components/Logo.jsx';

export default function AuthPage({ mode }) {
  const { setUser } = useAuth();
  const nav = useNavigate();
  const signup = mode === 'signup';
  const [form, setForm] = useState({ role: 'student', username: '', password: '', name: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const d = await api.post(signup ? '/api/auth/signup' : '/api/auth/login', form);
      if (d.pending) { setPending(true); return; }
      setUser(d.user);
      nav('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <div className="auth-hero">
        <Link to="/"><Logo size={44} /></Link>
        <h1>토익 스피킹,<br />진도대로 차근차근.</h1>
        <p>강사가 진도에 맞춰 공개한 모의고사와 파트별 연습으로 말하고, 문항별 채점과 예상 점수를 바로 확인하세요.</p>
        <ul>
          <li>난이도별 모의고사 30회 · 파트별 연습 100문제</li>
          <li>Part 1 발음 자동 체크 (무엇으로 들렸는지 표시)</li>
          <li>문항별 채점 (Q11은 5점 만점) · 예상 점수와 등급</li>
          <li>약점 단어 발음 연습 · 답안 템플릿 · 친구와 진행 상황 공유</li>
        </ul>
        <div className="auth-install"><InstallApp className="btn soft" /></div>
      </div>
      {pending ? (
        <div className="auth-card">
          <h2>가입 신청 완료 ⏳</h2>
          <p>강사 계정은 <b>관리자 승인</b> 후에 사용할 수 있어요. 승인되면 아이디 <b>{form.username}</b>로 로그인하세요.</p>
          <Link className="btn primary block" to="/login">로그인 화면으로</Link>
        </div>
      ) : (
      <form className="auth-card" onSubmit={submit}>
        <h2>{signup ? '계정 만들기' : '로그인'}</h2>
        {signup && (
          <div className="seg">
            {[['student', '학생'], ['teacher', '강사']].map(([v, l]) => (
              <button type="button" key={v} className={form.role === v ? 'on' : ''} onClick={() => setForm({ ...form, role: v })}>{l}</button>
            ))}
          </div>
        )}
        {signup && form.role === 'teacher' && <p className="muted small">강사 계정은 관리자가 승인한 뒤에 로그인할 수 있어요.</p>}
        {signup && (
          <label>이름<input value={form.name} onChange={set('name')} placeholder="홍길동" required /></label>
        )}
        <label>아이디<input value={form.username} onChange={set('username')} placeholder="영문/숫자 3~30자" autoComplete="username" required /></label>
        <label>비밀번호<input type="password" value={form.password} onChange={set('password')} placeholder={signup ? '6자 이상' : ''} autoComplete={signup ? 'new-password' : 'current-password'} required /></label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary block" disabled={busy}>{busy ? '잠시만요…' : signup ? '가입하기' : '로그인'}</button>
        <p className="muted center">
          {signup ? <>이미 계정이 있나요? <Link to="/login">로그인</Link></> : <>처음이신가요? <Link to="/signup">회원가입</Link></>}<br /><Link to="/" className="small">← 시작 페이지로</Link>
        </p>
      </form>
      )}
    </div>
  );
}
