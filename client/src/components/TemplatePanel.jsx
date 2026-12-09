import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../lib/useData.js';

// 연습 화면 옆에 띄우는 파트별 전략 + 내 템플릿
export default function TemplatePanel({ part }) {
  const { data } = useData('/api/templates');
  const [open, setOpen] = useState(true);
  if (!data) return null;
  const mine = data.mine.filter((t) => t.part === part);
  // 연습 화면 옆에는 선생님 템플릿만 (강사 화면에 학생 템플릿을 전부 띄우면 너무 많다)
  const shared = data.shared.filter((t) => t.part === part && t.author_role === 'teacher');
  const st = data.strategies[part];
  return (
    <aside className="side">
      <div className="card" style={{ padding: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h3>📌 Part {part} 전략</h3>
          <button className="btn ghost xs" onClick={() => setOpen(!open)}>{open ? '접기' : '펼치기'}</button>
        </div>
        {open && <ul className="tips" style={{ marginTop: 10 }}>{st.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>}
      </div>
      {[...shared.map((t) => ({ ...t, from: `${t.author} 선생님` })), ...mine].map((t) => (
        <div className="tpl" key={t.id}>
          <div className="row" style={{ justifyContent: 'space-between' }}><b>{t.title}</b>{t.from && <span className="badge b-teacher">{t.from}</span>}</div>
          <pre>{t.body}</pre>
        </div>
      ))}
      {!mine.length && (
        <div className="tpl">
          <b>기본 템플릿</b>
          <pre>{st.template}</pre>
        </div>
      )}
      <Link className="btn ghost sm" to={`/templates?part=${part}`}>템플릿 관리 →</Link>
    </aside>
  );
}
