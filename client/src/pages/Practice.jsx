import { Link } from 'react-router-dom';
import { useData } from '../lib/useData.js';
import { Loading } from '../components/ui.jsx';
import { LockedNote } from './Mocks.jsx';

export default function Practice() {
  const { data } = useData('/api/catalog');
  if (!data) return <Loading />;
  return (
    <div className="page">
      <div className="page-head">
        <div><h1>파트별 연습</h1><p className="muted">파트마다 20문제. 답변 후 바로 채점(Part 5는 5점 만점)과 피드백을 받아요.</p></div>
      </div>
      <LockedNote catalog={data} />
      <div className="tiles" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
        {[1, 2, 3, 4, 5].map((n) => {
          const P = data.parts[n];
          const items = data.items.filter((x) => x.type === 'practice' && x.part === n);
          const open = items.filter((x) => x.released).length;
          const done = items.filter((x) => data.done[x.key]).length;
          return (
            <Link key={n} to={`/practice/${n}`} className="part-card">
              <span className="num">PART {n} · {P.q}</span>
              <h2>{P.short}</h2>
              <p className="muted small">{P.desc} · 준비 {P.read ? `읽기 ${P.read}초 + ` : ''}{P.prep}초 · 답변 {Array.isArray(P.speak) ? P.speak.join('/') : P.speak}초</p>
              <div className="progress"><i style={{ width: `${(done / items.length) * 100}%` }} /></div>
              <span className="muted small">공개 {open}/{items.length} · 완료 {done}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
