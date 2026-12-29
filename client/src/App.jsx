import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { api } from './lib/api.js';
import Landing from './pages/Landing.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Layout from './components/Layout.jsx';
import StudentHome from './pages/StudentHome.jsx';
import TeacherHome from './pages/TeacherHome.jsx';
import Mocks from './pages/Mocks.jsx';
import ItemRun from './pages/ItemRun.jsx';
import Practice from './pages/Practice.jsx';
import PracticePart from './pages/PracticePart.jsx';
import Words from './pages/Words.jsx';
import Templates from './pages/Templates.jsx';
import Friends from './pages/Friends.jsx';
import ProgressPage from './pages/ProgressPage.jsx';
import Release from './pages/Release.jsx';
import StudentDetail from './pages/StudentDetail.jsx';
import AttemptPage from './pages/AttemptPage.jsx';
import AdminHome from './pages/AdminHome.jsx';
import Chat from './pages/Chat.jsx';
import MicTest from './pages/MicTest.jsx';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export default function App() {
  const [user, setUser] = useState(undefined);
  const [config, setConfig] = useState({ aiGrading: false });

  useEffect(() => {
    api.get('/api/auth/me').then((d) => setUser(d.user)).catch(() => setUser(null));
    api.get('/api/config').then(setConfig).catch(() => {});
  }, []);

  const logout = async () => {
    await api.post('/api/auth/logout');
    setUser(null);
  };

  if (user === undefined) return <div className="boot"><img src="/logo.svg" alt="" /></div>;

  return (
    <AuthCtx.Provider value={{ user, setUser, logout, config }}>
      <Routes>
        {!user ? (
          <>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/signup" element={<AuthPage mode="signup" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </>
        ) : (
          <>
            <Route element={<Layout />}>
              <Route path="/" element={user.admin ? <AdminHome /> : user.role === 'teacher' ? <TeacherHome /> : <StudentHome />} />
              <Route path="/mocks" element={<Mocks />} />
              <Route path="/mocks/:n" element={<ItemRun type="mock" />} />
              <Route path="/practice" element={<Practice />} />
              <Route path="/practice/:part" element={<PracticePart />} />
              <Route path="/practice/:part/:id" element={<ItemRun type="practice" />} />
              <Route path="/words" element={<Words />} />
              <Route path="/chat" element={<Chat />} />
              <Route path="/mic-test" element={<MicTest />} />
              <Route path="/templates" element={<Templates />} />
              <Route path="/friends" element={<Friends />} />
              <Route path="/progress/:id" element={<ProgressPage />} />
              <Route path="/release" element={<Release />} />
              <Route path="/students/:id" element={<StudentDetail />} />
              <Route path="/attempts/:id" element={<AttemptPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </>
        )}
      </Routes>
    </AuthCtx.Provider>
  );
}
