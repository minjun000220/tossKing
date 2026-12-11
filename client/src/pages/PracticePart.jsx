import { Link, useParams } from 'react-router-dom';
import { maxOf, fmt1 } from '@shared/score.js';
import { useData } from '../lib/useData.js';
import { Diff, Loading, DIFF } from '../components/ui.jsx';
import { LockedNote } from './Mocks.jsx';

export default function PracticePart() {
  const part = Number(useParams().part);
  const { data } = useData('/api/catalog');
  if (!data) return <Loading />;
  const P = data.parts[part];
  const items = data.items.filter((x) => x.type === 'practice' && x.part === part);
  return (
    <div className="page">
      <Link to="/practice" className="back">← 파트별 연습</Link>
      <div className="page-head">
        <div><h1>Part {part} · {P.short}</h1><p className="muted">{P.name} ({P.q})</p></div>
        <Link className="btn soft" to={`/templates?part=${part}`}>Part {part} 전략·템플릿</Link>
      </div>
      <LockedNote catalog={data} />
      {['easy', 'medium', 'hard'].map((d) => {
        const list = items.filter((x) => x.difficulty === d);
        if (!list.length) return null;
        return (
          <section key={d} className="runner">
            <div className="sec-title"><h2>{DIFF[d]}</h2></div>
            <div className="tiles">
              {list.map((x) => {
                const done = data.done[x.key];
                const body = (
                  <>
                    {done && <span className="done">✓ {done.top != null ? fmt1(done.top) : ''}/{maxOf(part)}</span>}
                    <span className="muted small">#{x.idx}</span>
                    <h3>{x.released ? '' : '🔒 '}{x.title}</h3>
                    <div className="meta"><Diff d={x.difficulty} />{done ? ` ${done.n}회` : ''}</div>
                  </>
                );
                const id = x.key.split(':')[1];
                return x.released
                  ? <Link key={x.key} className="tile" to={`/practice/${part}/${id}`}>{body}</Link>
                  : <div key={x.key} className="tile locked">{body}</div>;
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
