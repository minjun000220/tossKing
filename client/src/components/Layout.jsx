import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../App.jsx';
import Logo from './Logo.jsx';
import InstallApp from './InstallApp.jsx';
import OpenInChrome from './OpenInChrome.jsx';

export default function Layout() {
  const { user, logout } = useAuth();
  const teacher = user.role === 'teacher';
  const links = user.admin
    ? [['/', '관리자'], ['/mocks', '모의고사'], ['/practice', '파트별 연습'], ['/words', '발음 연습'], ['/chat', 'AI 튜터']]
    : teacher
    ? [['/', '내 학생'], ['/release', '자료 공개'], ['/mocks', '모의고사'], ['/practice', '파트별 연습'], ['/words', '발음 연습'], ['/chat', 'AI 튜터'], ['/templates', '답안 템플릿']]
    : [['/', '홈'], ['/mocks', '모의고사'], ['/practice', '파트별 연습'], ['/words', '발음 연습'], ['/chat', 'AI 튜터'], ['/templates', '답안 템플릿'], ['/friends', '친구']];
  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand"><Logo size={30} /></Link>
        <nav className="nav">
          {links.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}
        </nav>
        <div className="topbar-right">
          <InstallApp className="btn soft sm install-btn" />
          <OpenInChrome className="btn soft sm install-btn" />
          <span className={`role-pill ${user.admin ? "admin" : user.role}`}>{user.admin ? '관리자' : teacher ? '강사' : '학생'}</span>
          <span className="me">{user.name} <small>@{user.username}</small></span>
          <button className="btn ghost sm" onClick={logout}>로그아웃</button>
        </div>
      </header>
      <main className="main"><Outlet /></main>
    </div>
  );
}
