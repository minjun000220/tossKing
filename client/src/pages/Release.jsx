import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { Loading, DIFF } from '../components/ui.jsx';

// 강사: 진도에 맞게 자료 공개. 기본은 학생별 개별 공개, '전체 학생'은 따로 선택해야 한다.
export default function Release() {
  const [sp, setSp] = useSearchParams();
  const [cat, setCat] = useState(null);
  const [links, setLinks] = useState(null);
  const [pending, setPending] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/api/catalog').then(setCat);
  const loadLinks = () => api.get('/api/links').then((d) => { setLinks(d.links.filter((l) => l.status === 'accepted')); setPending(d.links.filter((l) => l.status === 'pending')); });
  useEffect(() => { load(); loadLinks(); }, []);
  const accept = async (id) => { await api.post(`/api/links/${id}/accept`); await loadLinks(); };
  const PendingNote = () => pending.length > 0 && (
    <div className="lock-note warn" style={{ flexWrap: 'wrap' }}>
      ⏳ 수락하지 않은 연결 요청이 있어요. 수락해야 그 학생에게 자료를 공개할 수 있어요:
      {pending.map((l) => <button key={l.id} className="btn primary xs" onClick={() => accept(l.id)}>{l.other_name} (@{l.other_username}) 수락</button>)}
    </div>
  );
  if (!cat || !links) return <Loading />;

  const param = sp.get('link');
  const linkId = param === 'all' ? 0 : Number(param) || links[0]?.id || 0;
  const isAll = linkId === 0;
  const current = links.find((l) => l.id === linkId);

  const own = (x) => x.scope.includes(linkId);
  const viaAll = (x) => !isAll && x.scope.includes(0);
  const visible = (x) => own(x) || viaAll(x);
  const toggle = async (keys, value) => {
    setBusy(true);
    try { await api.post('/api/releases', { keys, linkId, on: value }); await load(); } finally { setBusy(false); }
  };
  const countFor = (id) => cat.items.filter((x) => x.scope.includes(id) || x.scope.includes(0)).length;

  if (!links.length) {
    return (
      <div className="page">
        <div className="page-head"><div><h1>자료 공개</h1></div></div>
        <PendingNote />
        <div className="empty">아직 연결된 학생이 없어요. 학생이 강사 아이디로 연결 요청을 보내면 <Link to="/">내 학생</Link>에서 수락할 수 있어요.</div>
      </div>
    );
  }

  const Group = ({ title, items, label }) => {
    const n = items.filter(visible).length;
    return (
      <section className="card rel-group">
        <div className="rel-head">
          <h3>{title} <span className="muted small">{n}/{items.length} 공개</span></h3>
          <div className="row">
            <button className="btn soft xs" disabled={busy || items.every(visible)} onClick={() => toggle(items.filter((x) => !visible(x)).map((x) => x.key), true)}>모두 공개</button>
            <button className="btn ghost xs" disabled={busy || !items.some(own)} onClick={() => toggle(items.filter(own).map((x) => x.key), false)}>모두 숨기기</button>
          </div>
        </div>
        <div className="rel-items">
          {items.map((x) => {
            const [tag, name] = label(x);
            return (
              <label key={x.key} className={`rel-item ${visible(x) ? 'on' : ''} ${viaAll(x) ? 'via' : ''}`} title={viaAll(x) ? '전체 학생 공개로 열린 자료예요. 숨기려면 위에서 “전체 학생”을 선택하세요.' : name}>
                <input type="checkbox" checked={visible(x)} disabled={busy || viaAll(x)} onChange={(e) => toggle([x.key], e.target.checked)} />
                <span className="rel-text">
                  <span className="rel-tag">{tag}{viaAll(x) && <em> · 전체 공개</em>}</span>
                  <span className="rel-name">{name}</span>
                </span>
              </label>
            );
          })}
        </div>
      </section>
    );
  };

  const mocks = cat.items.filter((x) => x.type === 'mock');
  const pick = (v) => setSp({ link: String(v) });
  return (
    <div className="page">
      <div className="page-head">
        <div><h1>자료 공개</h1><p className="muted">학생을 고르고, 체크한 자료만 그 학생에게 보여요. 진도에 맞춰 조금씩 열어 주세요.</p></div>
      </div>

      <PendingNote />
      <div className="card rel-targets">
        <span className="small muted">공개 대상</span>
        <div className="chips">
          {links.map((l) => (
            <button key={l.id} className={`chip ${linkId === l.id ? 'on' : ''}`} onClick={() => pick(l.id)}>
              {l.other_name} <small>@{l.other_username} · {countFor(l.id)}</small>
            </button>
          ))}
          <button className={`chip all ${isAll ? 'on' : ''}`} onClick={() => pick('all')}>👥 전체 학생 (공통)</button>
        </div>
      </div>

      {isAll
        ? <div className="lock-note warn">⚠️ 지금은 <b>전체 학생</b> 모드예요. 여기서 공개하면 연결된 모든 학생에게 한꺼번에 보입니다. 한 명에게만 열려면 위에서 학생을 고르세요.</div>
        : <div className="lock-note">✅ <b>{current?.other_name}</b> 학생에게만 공개/숨김이 적용돼요. 다른 학생에게는 영향이 없어요.</div>}

      {['easy', 'medium', 'hard'].map((d) => (
        <Group key={d} title={`모의고사 · ${DIFF[d]}`} items={mocks.filter((m) => m.difficulty === d)}
          label={(x) => [`${DIFF[d]}`, x.title]} />
      ))}
      {[1, 2, 3, 4, 5].map((p) => (
        <Group key={p} title={`Part ${p} 연습 · ${cat.parts[p].short}`} items={cat.items.filter((x) => x.type === 'practice' && x.part === p)}
          label={(x) => [`#${x.idx} · ${DIFF[x.difficulty]}`, x.title]} />
      ))}
      <Group title="발음 연습 단원" items={cat.items.filter((x) => x.type === 'words')} label={(x) => [x.key.replace('words:u', 'Unit '), x.title]} />
    </div>
  );
}
