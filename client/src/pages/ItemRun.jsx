import { Link, useParams } from 'react-router-dom';
import { useData } from '../lib/useData.js';
import Session from '../components/Session.jsx';
import TemplatePanel from '../components/TemplatePanel.jsx';
import { Diff, Loading } from '../components/ui.jsx';
import { toQuestions } from '@shared/questions.js';

export default function ItemRun({ type }) {
  const { n, part, id } = useParams();
  const key = type === 'mock' ? `mock:${n}` : `p${part}:${id}`;
  const { data, error } = useData(`/api/items/${encodeURIComponent(key)}`);
  const back = type === 'mock' ? ['/mocks', '모의고사'] : [`/practice/${part}`, `Part ${part} 연습`];

  if (error) return <div className="page narrow"><Link className="back" to={back[0]}>← {back[1]}</Link><div className="lock-note">🔒 {error.message}</div></div>;
  if (!data) return <Loading />;
  const item = data.item;
  const questions = toQuestions(item);
  const title = type === 'mock' ? item.title : `Part ${part} · ${item.title}`;

  return (
    <div className={`page ${type === 'mock' ? 'narrow' : ''}`}>
      <Link className="back" to={back[0]}>← {back[1]}</Link>
      <div className="page-head"><div><h1>{title}</h1><div className="row" style={{ marginTop: 6 }}><Diff d={item.difficulty} /></div></div></div>
      {type === 'mock' ? (
        <Session key={key} questions={questions} kind="mock" itemKey={key} title={item.title} part={0} defaultMode="exam" />
      ) : (
        <div className="two-col">
          <Session key={key} questions={questions} kind="practice" itemKey={key} title={title} part={Number(part)} />
          <TemplatePanel part={Number(part)} />
        </div>
      )}
    </div>
  );
}
