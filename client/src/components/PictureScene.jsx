import { useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { Person, personProps } from './scene/people.jsx';
import { OBJ } from './scene/objects.jsx';
import { parseGroup } from './scene/map.js';
import Background, { INDOOR, SEA, HORIZON } from './scene/backgrounds.jsx';

// Part 2 사진: 장면 데이터를 직접 그린 일러스트로 렌더링한다.
// 강사가 실제 사진 URL을 지정하면 그 사진을 보여 준다.

const isP = (x) => typeof x === 'object';
const BOATS = new Set(['sailboat', 'motorboat', 'speedboat', 'canoe', 'ship', 'ferry']);
const TABLETOP = new Set(['laptop', 'monitor', 'cup', 'wine', 'champagne', 'pasta', 'noodles', 'soup', 'salad', 'sushi', 'plate', 'bento', 'pizza', 'burger', 'fries', 'cake', 'bigcake', 'cupcake', 'donut', 'bowl', 'eggs', 'milk', 'candle', 'microscope', 'tubes', 'petri', 'sake', 'deskphone', 'papers', 'chocolate', 'popcorn', 'testtube', 'ice', 'globe']);
const STANDERS = new Set(['chef', 'chefW', 'seller', 'scientist', 'scientistW', 'doctor', 'doctorW', 'nurse', 'mechanic', 'worker', 'workerW', 'teacherM', 'teacherW', 'artist', 'attendant', 'pilot', 'police']);
const HANG = new Set(['lamp', 'lantern', 'spotlight']);
const zOf = (x) => (isP(x) ? 'p' : OBJ[x]?.z || 'g');

// 한 그룹 → 그림 덩어리 {w, h, els:[{x, y, s, node}]} (단위: 사람 키 100)
function buildCluster(items, ctx, seed) {
  const people = items.filter(isP);
  const objs = items.filter((x) => !isP(x) && OBJ[x]);
  const els = [];
  const pnode = (pp, i, extra = {}) => <Person {...personProps(pp.p, seed * 7 + i * 13, { ...pp, ...extra })} />;

  if (!people.length) {
    const small = objs.filter((x) => OBJ[x].z === 's');
    if (small.length === objs.length) {
      // 소품만 있으면 받침(탁자/좌판/타월)을 깔아 준다
      const support = ctx.setting === 'beach' ? 'towel' : ctx.indoor && ['store', 'kitchen', 'cafe', 'lab', 'airport', 'hospital'].includes(ctx.setting) ? 'counter' : 'table';
      const S = OBJ[support];
      const top = support === 'towel' ? -6 : -S.h;
      const sc = 1.7;
      const tw = small.reduce((a, x) => a + OBJ[x].w * sc + 4, 0);
      const w = Math.max(S.w, tw + 16);
      els.push({ x: 0, y: 0, s: 1, sx: w / S.w, node: S.d });
      let cx = -tw / 2;
      for (const x of small) { const ow = OBJ[x].w * sc; els.push({ x: cx + ow / 2, y: top, s: sc, node: OBJ[x].d }); cx += ow + 4; }
      return { w, h: S.h + 30, els };
    }
    let cx = 0;
    const list = objs.map((x) => ({ x, s: OBJ[x].z === 's' ? 2 : 1 }));
    const tw = list.reduce((a, o) => a + OBJ[o.x].w * o.s + 8, -8);
    cx = -tw / 2;
    let h = 0;
    for (const o of list) {
      const ob = OBJ[o.x];
      const ow = ob.w * o.s;
      const lift = ob.z === 'w' ? -30 : 0;
      els.push({ x: cx + ow / 2, y: lift, s: o.s, node: ob.d });
      h = Math.max(h, ob.h * o.s - lift);
      cx += ow + 8;
    }
    return { w: tw, h, els };
  }

  const small = objs.filter((x) => OBJ[x].z === 's');
  const big = objs.filter((x) => OBJ[x].z !== 's');
  const special = people.some((pp) => ['run', 'walk', 'cyclist', 'wheel', 'surf', 'lift', 'yoga'].includes(personProps(pp.p, 0, pp).pose));
  const atTable = ctx.indoor && !special && small.some((x) => TABLETOP.has(x));

  if (atTable) {
    const stand = people.every((pp) => STANDERS.has(pp.p)) || ['store', 'airport', 'lab'].includes(ctx.setting);
    const T = OBJ[stand ? 'counter' : (['office', 'meeting', 'classroom'].includes(ctx.setting) ? 'desk' : 'table')];
    const gap = 40;
    const pw = people.length * gap;
    const sc = 1.15;
    const tw = small.reduce((a, x) => a + OBJ[x].w * sc + 4, 0);
    const w = Math.max(pw + 20, tw + 20, T.w * 0.8);
    if (!stand) els.push({ x: -pw / 2 + gap / 2 - 4, y: -2, s: 0.9, node: OBJ.chair.d, behind: true });
    people.forEach((pp, i) => els.push({ x: -pw / 2 + gap / 2 + i * gap, y: 0, s: 1, node: pnode(pp, i, stand ? {} : { pose: 'sit' }) }));
    els.push({ x: 0, y: 0, s: 1, sx: w / T.w, node: T.d });
    let cx = -tw / 2;
    for (const x of small) { const ow = OBJ[x].w * sc; els.push({ x: cx + ow / 2, y: -T.h, s: sc, node: OBJ[x].d }); cx += ow + 4; }
    let bx = w / 2 + 6;
    for (const x of big) { const ob = OBJ[x]; els.push({ x: bx + ob.w / 2, y: ob.z === 'w' ? -40 : 0, s: 1, node: ob.d }); bx += ob.w + 6; }
    return { w: Math.max(w, bx * 2), h: 110, els };
  }

  // 서 있는 사람들: 소품은 손에 들고, 큰 물건은 옆에
  const holds = [...small];
  const gap = 38;
  let cx = 0;
  const parts = [];
  people.forEach((pp, i) => {
    const pr = personProps(pp.p, seed * 7 + i * 13, pp);
    const hold = holds.length && !['lift', 'yoga', 'cyclist', 'surf'].includes(pr.pose) ? holds.shift() : null;
    const node = <Person {...pr} hold={hold ? <g transform="scale(1.25)">{OBJ[hold].d}</g> : null} />;
    const w = pr.pose === 'cyclist' ? 76 : pr.pose === 'surf' ? 70 : pr.pose === 'wheel' ? 50 : pr.pose === 'yoga' ? 52 : gap * (pr.scale || 1) + 4;
    parts.push({ w, node });
  });
  for (const x of holds) parts.push({ w: OBJ[x].w * 1.8 + 6, node: OBJ[x].d, s: 1.8 });
  for (const x of big) parts.push({ w: OBJ[x].w + 8, node: OBJ[x].d, y: OBJ[x].z === 'w' ? -40 : 0 });
  const tw = parts.reduce((a, p) => a + p.w, 0);
  cx = -tw / 2;
  for (const p of parts) { els.push({ x: cx + p.w / 2, y: p.y || 0, s: p.s || 1, node: p.node }); cx += p.w; }
  const h = Math.max(100, ...big.map((x) => OBJ[x].h));
  return { w: tw, h, els };
}

function zoneOf(items, ctx) {
  const zs = items.map(zOf);
  if (ctx.sea && items.some((x) => (isP(x) ? x.p === 'surfer' : BOATS.has(x)))) return 'sea';
  if (zs.every((z) => z === 'k')) return 'k';
  if (zs.every((z) => z === 'w')) return ctx.indoor ? 'w' : 'k';
  if (!zs.includes('p') && zs.includes('b')) return 'b';
  return 'g';
}

const Cluster = ({ c, x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {c.els.filter((e) => e.behind).map((e, i) => <g key={`b${i}`} transform={`translate(${e.x} ${e.y}) scale(${(e.sx || 1) * e.s} ${e.s})`}>{e.node}</g>)}
    {c.els.filter((e) => !e.behind).map((e, i) => <g key={i} transform={`translate(${e.x} ${e.y}) scale(${(e.sx || 1) * e.s} ${e.s})`}>{e.node}</g>)}
  </g>
);

// 한 줄에 덩어리들을 고르게 배치
function row(clusters, { y, scale, left = 20, right = 780, maxH }) {
  if (!clusters.length) return [];
  const avail = right - left;
  let s = scale;
  const sum = clusters.reduce((a, c) => a + c.w, 0);
  const gapMin = 14;
  if (sum * s + gapMin * (clusters.length - 1) > avail) s = (avail - gapMin * (clusters.length - 1)) / sum;
  if (maxH) s = Math.min(s, maxH / Math.max(...clusters.map((c) => c.h)));
  const gap = (avail - sum * s) / (clusters.length + 1);
  let x = left + gap;
  return clusters.map((c) => { const cx = x + (c.w * s) / 2; x += c.w * s + gap; return { c, x: cx, y, s }; });
}

function Drawing({ q }) {
  const setting = q.setting || 'office';
  const ctx = { setting, indoor: INDOOR.has(setting), sea: SEA.has(setting) };
  const hz = HORIZON(setting);
  const zones = { k: [], w: [], b: [], sea: [], g: [] };
  (q.scene || '').split(/\s+/).filter(Boolean).forEach((g, gi) => {
    const items = parseGroup(g, setting);
    if (!items.length) return;
    const z = zoneOf(items, ctx);
    if (z === 'k' || z === 'w') { for (const x of items) zones[z].push(x); return; }
    zones[z].push({ c: buildCluster(items, ctx, gi + 1 + (q.no || 0)), gi, people: items.some(isP) });
  });

  // 지면: 사람·작은 덩어리는 앞줄, 큰 물건(차량·가구 등)과 넘치는 것은 뒷줄
  const g = zones.g;
  let front = g.filter((x) => x.people || x.c.w < 130);
  let back = g.filter((x) => !front.includes(x));
  while (front.length > 4) back.unshift(front.pop());
  // 첫 그룹(주인공)을 가운데로
  if (front.length >= 3) { const [a, ...rest] = front; front = [...rest.slice(0, Math.floor(rest.length / 2)), a, ...rest.slice(Math.floor(rest.length / 2))]; }
  const frontY = 490;
  const backY = hz + (ctx.indoor ? 62 : 58);
  const placedBack = row(back.map((x) => x.c), { y: backY, scale: 1.15, maxH: backY - 40 });
  const placedFront = row(front.map((x) => x.c), { y: frontY, scale: 1.8, maxH: 320 });
  // 실내에서 건물 같은 배경 요소는 창밖 풍경이라 그리지 않는다 (공항 활주로의 비행기만 창밖에 작게)
  const bItems = ctx.indoor ? (setting === 'airport' ? zones.b : []) : zones.b;
  const placedB = ctx.indoor
    ? row(bItems.map((x) => x.c), { y: 246, scale: 0.42, left: 120, right: 680, maxH: 60 })
    : row(bItems.map((x) => x.c), { y: hz + 6, scale: 0.95, maxH: hz - 20 });
  const placedSea = row(zones.sea.map((x) => x.c), { y: hz - 14, scale: 0.75, left: 60, right: 740, maxH: 90 });

  const sky = zones.k.map((x, i, a) => {
    const ob = OBJ[x];
    const s = x === 'fog' ? 2.7 : 0.9;
    const px = x === 'fog' ? 400 : x === 'sun' ? 700 : x === 'rain' ? 400 : 120 + ((i + 0.5) * 560) / a.length;
    const py = x === 'fog' ? 260 : x === 'rain' ? 150 : x === 'sunset' ? hz - 80 : 110 + (i % 2) * 30;
    return <g key={`k${i}`} transform={`translate(${px} ${py}) scale(${s})`}>{ob.d}</g>;
  });
  const wall = zones.w.map((x, i, a) => {
    const ob = OBJ[x];
    const hang = HANG.has(x);
    const px = 90 + ((i + 0.5) * 620) / a.length;
    const s = hang ? 1.3 : ob.w > 120 ? 1.4 : 1.25;
    return <g key={`w${i}`} transform={`translate(${px} ${hang ? 90 : 250}) scale(${s})`}>{ob.d}</g>;
  });

  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label={q.description || 'Part 2 picture'}>
      <Background setting={setting} id={`sky-${q.key || 'x'}`.replace(/[^\w-]/g, '')} />
      {placedB.map((p, i) => <Cluster key={`b${i}`} {...p} />)}
      {wall}
      {sky.filter((_, i) => zones.k[i] !== 'fog')}
      {placedSea.map((p, i) => <Cluster key={`s${i}`} {...p} />)}
      {placedBack.map((p, i) => <Cluster key={`r${i}`} {...p} />)}
      {placedFront.map((p, i) => <Cluster key={`f${i}`} {...p} />)}
      {sky.filter((_, i) => zones.k[i] === 'fog')}
    </svg>
  );
}

export default function PictureScene({ q, editable, onChange }) {
  const [busy, setBusy] = useState(false);
  const drawing = useMemo(() => (q.photo ? null : <Drawing q={q} />), [q.scene, q.setting, q.key, q.photo]); // eslint-disable-line react-hooks/exhaustive-deps

  const edit = async () => {
    const url = prompt('실제 사진 이미지 주소(URL)를 입력하세요. 비우면 기본 사진으로 돌아갑니다.', q.image || '');
    if (url === null) return;
    setBusy(true);
    try {
      await api.put('/api/overrides', { key: q.key, url: url.trim() });
      onChange?.(url.trim() || null);
    } catch (e) { alert(e.message); } finally { setBusy(false); }
  };

  return (
    <div>
      <div className="scene">
        {q.image || q.photo ? <img src={q.image || q.photo} alt="문제 사진" /> : drawing}
        {!q.image && q.photo && q.credit && <span className="credit">Photo: {q.credit} / Pixabay</span>}
      </div>
      {editable && q.key && (
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn ghost xs" onClick={edit} disabled={busy}>📷 실제 사진으로 바꾸기 (강사)</button>
          {q.image && <span className="muted small">강사가 지정한 사진</span>}
        </div>
      )}
    </div>
  );
}
