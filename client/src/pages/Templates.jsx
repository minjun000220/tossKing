import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useData } from '../lib/useData.js';
import { Loading, PART_NAMES } from '../components/ui.jsx';
import { useAuth } from '../App.jsx';

function Editor({ init, onSave, onCancel, teacher }) {
  const [f, setF] = useState(init);
  return (
    <div className="tpl">
      <div className="row">
        <select value={f.part} onChange={(e) => setF({ ...f, part: Number(e.target.value) })}>
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>Part {n} · {PART_NAMES[n]}</option>)}
        </select>
        <input className="grow" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="제목 (예: Part 3 Q7 만능 틀)" />
      </div>
      <textarea rows={9} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} placeholder="답안 템플릿 / 전략 메모" />
      {teacher && <label className="check sm"><input type="checkbox" checked={!!f.shared} onChange={(e) => setF({ ...f, shared: e.target.checked })} /> 내 학생들에게 공유</label>}
      <div className="row end">
        <button className="btn ghost sm" onClick={onCancel}>취소</button>
        <button className="btn primary sm" onClick={() => onSave(f)}>저장</button>
      </div>
    </div>
  );
}

export default function Templates() {
  const { user } = useAuth();
  const teacher = user.role === 'teacher';
  const [sp, setSp] = useSearchParams();
  const part = Number(sp.get('part')) || 1;
  const { data, reload } = useData('/api/templates');
  const [editing, setEditing] = useState(null);

  if (!data) return <Loading />;
  const st = data.strategies[part];
  const save = async (f) => {
    if (f.id) await api.put(`/api/templates/${f.id}`, f);
    else await api.post('/api/templates', f);
    setEditing(null);
    reload();
  };
  const del = async (id) => { if (confirm('이 템플릿을 삭제할까요?')) { await api.del(`/api/templates/${id}`); reload(); } };
  const mine = data.mine.filter((t) => t.part === part);
  const shared = data.shared.filter((t) => t.part === part);

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>답안 템플릿 · 전략</h1><p className="muted">파트별 전략을 보고, 나만의 답변 틀을 저장하세요. 연습 화면 옆에 자동으로 떠요.</p></div>
        <button className="btn primary" onClick={() => setEditing({ part, title: '', body: st.template, shared: teacher })}>+ 새 템플릿</button>
      </div>
      <div className="seg">
        {[1, 2, 3, 4, 5].map((n) => <button key={n} className={n === part ? 'on' : ''} onClick={() => setSp({ part: n })}>Part {n}</button>)}
      </div>

      <div className="two-col">
        <div className="runner">
          {editing && <Editor init={editing} onSave={save} onCancel={() => setEditing(null)} teacher={teacher && (!editing.id || editing.user_id === user.id)} />}
          <h3>내 템플릿 ({mine.length})</h3>
          {!mine.length && !editing && <p className="muted small">아직 저장한 템플릿이 없어요. 오른쪽 기본 템플릿을 복사해서 시작해 보세요.</p>}
          {mine.map((t) => (editing?.id === t.id ? null : (
            <div className="tpl" key={t.id}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <b>{t.title}</b>
                <div className="row">
                  {teacher && t.shared ? <span className="badge b-teacher">학생 공유 중</span> : null}
                  <button className="btn ghost xs" onClick={() => setEditing({ ...t, shared: !!t.shared })}>수정</button>
                  <button className="btn ghost xs danger" onClick={() => del(t.id)}>삭제</button>
                </div>
              </div>
              <pre>{t.body}</pre>
            </div>
          )))}
          {shared.length > 0 && <h3>{teacher ? '학생들이 만든 템플릿' : '선생님이 공유한 템플릿'} ({shared.length})</h3>}
          {shared.length > 0 && <p className="muted small">{teacher ? '내 학생이 만든 템플릿이에요. 보고 바로 고쳐 줄 수 있어요.' : '선생님 템플릿도 같이 고칠 수 있어요. 고친 내용은 선생님 화면에도 바로 보여요.'}</p>}
          {shared.map((t) => (editing?.id === t.id ? null : (
            <div className="tpl" key={t.id}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <b>{t.title}</b>
                <div className="row">
                  <span className="badge b-teacher">{t.author} {t.author_role === 'teacher' ? '선생님' : '학생'}</span>
                  <button className="btn ghost xs" onClick={() => setEditing({ ...t, shared: !!t.shared })}>수정</button>
                  <button className="btn ghost xs" onClick={() => setEditing({ part, title: `${t.title} (내 버전)`, body: t.body, shared: teacher })}>내 템플릿으로 복사</button>
                </div>
              </div>
              <pre>{t.body}</pre>
            </div>
          )))}
        </div>
        <aside className="side">
          <div className="card" style={{ padding: 16 }}>
            <h3 style={{ marginBottom: 10 }}>📌 {data.parts[part].name}</h3>
            <ul className="tips">{st.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </div>
          <div className="tpl">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <b>기본 템플릿</b>
              <button className="btn soft xs" onClick={() => setEditing({ part, title: `Part ${part} 내 템플릿`, body: st.template, shared: teacher })}>복사해서 편집</button>
            </div>
            <pre>{st.template}</pre>
          </div>
        </aside>
      </div>
    </div>
  );
}
