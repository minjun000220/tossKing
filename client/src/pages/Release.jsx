import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { Loading, DIFF } from '../components/ui.jsx';

// 강사: 진도에 맞게 자료 공개. 대상 = 내 학생 전체(0) 또는 특정 학생
export default function Release() {
  const [sp, setSp] = useSearchParams();
  const linkId = Number(sp.get('link')) || 0;
  const [cat, setCat] = useState(null);
  const [links, setLinks] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/api/catalog').then(setCat);
  useEffect(() => { load(); api.get('/api/links').then((d) => setLinks(d.links.filter((l) => l.status === 'accepted'))); }, []);
  if (!cat) return <Loading />;

  const on = (x) => x.scope.includes(linkId);
  const viaAll = (x) => linkId !== 0 && x.scope.includes(0);
  const toggle = async (keys, value) => {
    setBusy(true);
    try { await api.post('/api/releases', { keys, linkId, on: value }); await load(); } finally { setBusy(false); }
  };

  const Group = ({ title, items, label }) => {
    const allOn = items.every(on);
    return (
      <section className="card rel-group">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h3>{title} <span className="muted small">({items.filter(on).length}/{items.length} 공개)</span></h3>
          <div className="row">
            <button className="btn soft xs" disabled={busy || allOn} onClick={() => toggle(items.map((x) => x.key), true)}>모두 공개</button>
            <button className="btn ghost xs" disabled={busy || !items.some(on)} onClick={() => toggle(items.map((x) => x.key), false)}>모두 숨기기</button>
          </div>
        </div>
        <div className="rel-items">
          {items.map((x) => (
            <label key={x.key} className={`rel-item ${on(x) || viaAll(x) ? 'on' : ''}`}>
              <input type="checkbox" checked={on(x)} disabled={busy} onChange={(e) => toggle([x.key], e.target.checked)} />
              <span className="ellipsis">{label(x)}</span>
              {viaAll(x) && <small>전체 공개됨</small>}
            </label>
          ))}
        </div>
      </section>
    );
  };

  const mocks = cat.items.filter((x) => x.type === 'mock');
  return (
    <div className="page">
      <div className="page-head">
        <div><h1>자료 공개</h1><p className="muted">체크한 자료만 학생에게 보여요. 진도에 맞춰 조금씩 열어 주세요.</p></div>
        <label>공개 대상
          <select value={linkId} onChange={(e) => setSp(Number(e.target.value) ? { link: e.target.value } : {})}>
            <option value={0}>내 학생 전체</option>
            {links.map((l) => <option key={l.id} value={l.id}>{l.other_name} (@{l.other_username})만</option>)}
          </select>
        </label>
      </div>
      {linkId !== 0 && <div className="lock-note">이 학생에게만 추가로 공개합니다. “전체 공개됨” 표시는 전체 학생 대상으로 이미 열린 자료예요.</div>}
      {['easy', 'medium', 'hard'].map((d) => (
        <Group key={d} title={`모의고사 · ${DIFF[d]}`} items={mocks.filter((m) => m.difficulty === d)} label={(x) => x.title} />
      ))}
      {[1, 2, 3, 4, 5].map((p) => (
        <Group key={p} title={`Part ${p} 연습 · ${cat.parts[p].short}`} items={cat.items.filter((x) => x.type === 'practice' && x.part === p)}
          label={(x) => `#${x.idx} ${DIFF[x.difficulty]} · ${x.title}`} />
      ))}
      <Group title="발음 연습 단원" items={cat.items.filter((x) => x.type === 'words')} label={(x) => x.title} />
    </div>
  );
}
