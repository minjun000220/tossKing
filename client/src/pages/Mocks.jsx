import { Link } from 'react-router-dom';
import { useData } from '../lib/useData.js';
import { Diff, Loading, DIFF } from '../components/ui.jsx';
import { useAuth } from '../App.jsx';

export function LockedNote({ catalog }) {
  const { user } = useAuth();
  if (user.role === 'teacher') return <div className="lock-note">👩‍🏫 강사 미리보기: 모든 자료를 볼 수 있어요. 학생에게는 <Link to="/release">자료 공개</Link>에서 연 것만 보입니다.</div>;
  const who = (l) => `${l.name} (@${l.username})`;
  if (!catalog.hasTeacher) {
    if (catalog.pending?.length) return <div className="lock-note">⏳ {catalog.pending.map(who).join(', ')} 강사님의 <b>수락을 기다리는 중</b>이에요. 강사가 수락해야 공개된 자료가 보여요.</div>;
    return <div className="lock-note">🔒 강사와 연결되면 진도에 맞춰 자료가 공개돼요. <Link to="/">홈에서 연결하기</Link></div>;
  }
  if (!catalog.releasedCount) return <div className="lock-note">📭 연결된 강사: {catalog.teachers.map(who).join(', ')} · 아직 나에게 공개된 자료가 없어요.</div>;
  return null;
}

export default function Mocks() {
  const { data, error } = useData('/api/catalog');
  if (error) return <div className="page"><p className="error">{error.message}</p></div>;
  if (!data) return <Loading />;
  const mocks = data.items.filter((x) => x.type === 'mock');
  const open = mocks.filter((m) => m.released).length;
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>모의고사</h1>
          <p className="muted">실제 시험과 같은 11문항 · 약 20분. 끝나면 문항별 채점(Q1~10 3점, Q11 5점 만점)과 예상 점수를 보여 줘요. (공개 {open}/30)</p>
        </div>
      </div>
      <LockedNote catalog={data} />
      {['easy', 'medium', 'hard'].map((d) => (
        <section key={d} className="runner">
          <div className="sec-title"><h2>{DIFF[d]} <Diff d={d} /></h2></div>
          <div className="tiles">
            {mocks.filter((m) => m.difficulty === d).map((m) => {
              const done = data.done[m.key];
              const body = (
                <>
                  {done && <span className="done">✓ {done.best ?? ''}점</span>}
                  <h3>{m.released ? '' : '🔒 '}{m.title}</h3>
                  <div className="meta"><Diff d={m.difficulty} /> 11문항{done ? ` · ${done.n}회 응시` : ''}</div>
                </>
              );
              return m.released
                ? <Link key={m.key} to={`/mocks/${m.n}`} className="tile">{body}</Link>
                : <div key={m.key} className="tile locked">{body}<div className="meta">강사 공개 전</div></div>;
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
