// 사람 그림 (로컬 좌표: 발 = (0,0), 키 100, 위쪽이 음수)
// opt: skin, hair, hs(헤어스타일), top, bottom, skirt, coat, tie, hat, vest, apron, glasses, goggles,
//      backpack, beard, pose(stand|walk|run|wave|sit|yoga|lift|cyclist|wheel|surf), hold(손에 든 물건 JSX), cane, scale
export const SKINS = ['#f5d0b5', '#eabf9f', '#d9a37f', '#b97a56', '#8d5a3b', '#f1c7a5'];
export const HAIRS = ['#2b2118', '#3b2a20', '#4a3426', '#1d1d1f', '#6b4a2e', '#2b2118'];
const OUT = '#2b2b33';

function Hair({ hs, c, f }) {
  switch (hs) {
    case 'long': return <path d="M-12 -90 Q-13 -103 0 -104 Q13 -103 12 -90 L13 -72 Q8 -70 6 -76 L6 -88 Q0 -94 -6 -88 L-6 -76 Q-8 -70 -13 -72 Z" fill={c} />;
    case 'bun': return <g fill={c}><circle cx="0" cy="-104" r="5" /><path d="M-11.5 -88 Q-12 -101 0 -101 Q12 -101 11.5 -88 Q9 -95 0 -95 Q-9 -95 -11.5 -88Z" /></g>;
    case 'pony': return <g fill={c}><path d="M-11.5 -87 Q-12 -101 0 -101 Q12 -101 11.5 -87 Q9 -95 0 -95 Q-9 -95 -11.5 -87Z" /><path d="M10 -96 Q19 -92 15 -76 Q12 -84 9 -90Z" /></g>;
    case 'curly': return <g fill={c}>{[[-9, -95], [-4, -100], [3, -100], [9, -95], [-11, -89], [11, -89]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" />)}</g>;
    case 'bald': return <path d="M-11 -86 Q-11 -90 -9 -91 L-9 -86Z M11 -86 Q11 -90 9 -91 L9 -86Z" fill={c} />;
    case 'bob': return <path d="M-12 -88 Q-13 -102 0 -102 Q13 -102 12 -88 L12 -80 L8 -80 L8 -90 Q0 -95 -8 -90 L-8 -80 L-12 -80Z" fill={c} />;
    default: return <path d="M-11.5 -88 Q-12 -101 0 -101 Q12 -101 11.5 -88 Q9 -96 1 -95 Q-8 -97 -11.5 -88Z" fill={c} />;
  }
}

function Hat({ t }) {
  switch (t) {
    case 'chef': return <g fill="#fff" stroke="#d9dde3" strokeWidth="1"><rect x="-10" y="-104" width="20" height="9" /><circle cx="-6" cy="-109" r="6" /><circle cx="6" cy="-109" r="6" /><circle cx="0" cy="-112" r="7" /></g>;
    case 'hard': return <g><path d="M-12 -93 Q-12 -106 0 -106 Q12 -106 12 -93Z" fill="#fcc419" /><rect x="-14" y="-94" width="28" height="3" rx="1.5" fill="#f59f00" /></g>;
    case 'cap': return <g><path d="M-11 -93 Q-11 -104 0 -104 Q11 -104 11 -93Z" fill="#1c7ed6" /><rect x="0" y="-95" width="16" height="3" rx="1.5" fill="#1864ab" /></g>;
    case 'pilot': return <g><path d="M-12 -95 L12 -95 L10 -104 L-10 -104Z" fill="#1b2a4a" /><rect x="-12" y="-96" width="24" height="3" fill="#0b1630" /><circle cx="0" cy="-100" r="2" fill="#fcc419" /></g>;
    case 'police': return <g><path d="M-12 -95 L12 -95 L13 -103 L-13 -103Z" fill="#1b2a4a" /><rect x="-12" y="-96" width="24" height="3" fill="#000" /><circle cx="0" cy="-100" r="2" fill="#fcc419" /></g>;
    case 'fire': return <g><path d="M-13 -92 Q-13 -107 0 -107 Q13 -107 13 -92Z" fill="#e03131" /><rect x="-16" y="-93" width="32" height="3" rx="1.5" fill="#c92a2a" /></g>;
    case 'straw': return <g><ellipse cx="0" cy="-95" rx="19" ry="4" fill="#e9c46a" /><path d="M-10 -95 Q-10 -106 0 -106 Q10 -106 10 -95Z" fill="#f2d48a" /><rect x="-10" y="-98" width="20" height="2.5" fill="#c0392b" /></g>;
    case 'beret': return <ellipse cx="-2" cy="-100" rx="13" ry="5" fill="#c92a2a" />;
    case 'nurse': return <g><rect x="-8" y="-104" width="16" height="7" rx="1" fill="#fff" stroke="#d9dde3" /><path d="M0 -103 V-98 M-2.5 -100.5 H2.5" stroke="#e03131" strokeWidth="1.4" /></g>;
    case 'veil': return <path d="M-12 -96 Q0 -108 12 -96 L18 -60 Q0 -55 -18 -60Z" fill="#fff" opacity=".75" />;
    case 'grad': return <g><path d="M-14 -101 L0 -107 L14 -101 L0 -95Z" fill="#212529" /><path d="M10 -100 V-92" stroke="#fcc419" strokeWidth="1.2" /></g>;
    case 'sun': return <g><ellipse cx="0" cy="-96" rx="16" ry="3.5" fill="#fff3bf" /><path d="M-9 -96 Q-9 -105 0 -105 Q9 -105 9 -96Z" fill="#fff9db" /></g>;
    default: return null;
  }
}

export function Person(o) {
  const { skin = SKINS[0], hair = HAIRS[0], hs = 'short', top = '#4c6ef5', bottom = '#343a40', pose = 'stand', scale = 1 } = o;
  const shoe = o.shoe || '#212529';
  const sit = pose === 'sit' || pose === 'cyclist' || pose === 'wheel';
  const lift = pose === 'lift';
  const wave = pose === 'wave';
  // 다리
  let legs;
  if (pose === 'walk' || pose === 'run') {
    const a = pose === 'run' ? 24 : 14;
    legs = (
      <g>
        <g transform={`rotate(${a} -5 -42)`}><rect x="-9.5" y="-42" width="9" height="40" rx="4" fill={bottom} /><rect x="-10" y="-5" width="12" height="5" rx="2.5" fill={shoe} /></g>
        <g transform={`rotate(${-a} 5 -42)`}><rect x="0.5" y="-42" width="9" height="40" rx="4" fill={bottom} /><rect x="0" y="-5" width="12" height="5" rx="2.5" fill={shoe} /></g>
      </g>
    );
  } else if (pose === 'yoga') {
    legs = <g><ellipse cx="0" cy="-6" rx="24" ry="7" fill={bottom} /><circle cx="-18" cy="-5" r="4" fill={skin} /><circle cx="18" cy="-5" r="4" fill={skin} /></g>;
  } else if (sit) {
    legs = <g><rect x="-10" y="-42" width="20" height="10" rx="4" fill={bottom} /><rect x="-10" y="-34" width="8" height="30" rx="4" fill={bottom} /><rect x="2" y="-34" width="8" height="30" rx="4" fill={bottom} /><rect x="-11" y="-6" width="10" height="5" rx="2.5" fill={shoe} /><rect x="1" y="-6" width="10" height="5" rx="2.5" fill={shoe} /></g>;
  } else if (o.skirt) {
    legs = <g><rect x="-8" y="-30" width="6" height="28" rx="3" fill={skin} /><rect x="2" y="-30" width="6" height="28" rx="3" fill={skin} /><path d="M-15 -26 L15 -26 L11 -46 L-11 -46Z" fill={o.skirt === true ? bottom : o.skirt} /><rect x="-10" y="-4" width="9" height="4" rx="2" fill={shoe} /><rect x="1" y="-4" width="9" height="4" rx="2" fill={shoe} /></g>;
  } else if (o.dress) {
    legs = <g><path d="M-24 -1 L24 -1 L12 -48 L-12 -48Z" fill={o.dress} /></g>;
  } else {
    legs = <g><rect x="-10" y="-44" width="9" height="42" rx="4" fill={bottom} /><rect x="1" y="-44" width="9" height="42" rx="4" fill={bottom} /><rect x="-11.5" y="-5" width="11" height="5" rx="2.5" fill={shoe} /><rect x="0.5" y="-5" width="11" height="5" rx="2.5" fill={shoe} /></g>;
  }
  const dy = sit ? 8 : pose === 'yoga' ? 32 : 0; // 앉으면 몸이 내려간다
  const armL = lift || wave ? 'rotate(160 -15 -76)' : pose === 'run' ? 'rotate(-30 -15 -76)' : pose === 'yoga' ? 'rotate(70 -15 -76)' : 'rotate(8 -15 -76)';
  const armR = lift ? 'rotate(-160 15 -76)' : pose === 'run' ? 'rotate(35 15 -76)' : pose === 'yoga' ? 'rotate(-70 15 -76)' : o.hold ? 'rotate(-40 15 -76)' : 'rotate(-8 15 -76)';
  const sleeve = o.coat || top;
  return (
    <g transform={`scale(${scale})`}>
      {pose === 'wheel' && <Wheelchair />}
      {pose === 'cyclist' && <Bike />}
      {pose === 'surf' && <g><ellipse cx="0" cy="-1" rx="34" ry="4" fill="#ff922b" /><path d="M-30 -1 H30" stroke="#fff" strokeWidth="1" /></g>}
      {o.cane && <path d="M-22 -2 L-17 -50" stroke="#fff" strokeWidth="2.5" />}
      {o.cane && <path d="M-22 -2 L-21 -10" stroke="#e03131" strokeWidth="2.5" />}
      <g transform={`translate(0 ${dy})`}>
        {pose !== 'yoga' && legs}
        {o.backpack && <rect x="-14" y="-78" width="28" height="30" rx="6" fill={o.backpack} />}
        {o.coat && <path d="M-16 -78 L16 -78 L18 -26 L-18 -26Z" fill={o.coat} stroke="#dee2e6" strokeWidth="1" />}
        {/* 팔 (뒤) */}
        <g transform={armL}><rect x="-19" y="-78" width="8" height="34" rx="4" fill={sleeve} /><circle cx="-15" cy="-43" r="4.2" fill={skin} /></g>
        {/* 몸통 */}
        <rect x="-15" y="-80" width="30" height="40" rx="9" fill={top} />
        {o.dress && <rect x="-15" y="-80" width="30" height="34" rx="9" fill={o.dress} />}
        {o.shirt && <path d="M-5 -80 L0 -66 L5 -80Z" fill={o.shirt} />}
        {o.tie && <path d="M-1.8 -78 L1.8 -78 L2.6 -62 L0 -58 L-2.6 -62Z" fill={o.tie} />}
        {o.lapel && <path d="M-6 -80 L0 -64 L-9 -66Z M6 -80 L0 -64 L9 -66Z" fill={o.lapel} />}
        {o.vest && <g fill={o.vest}><path d="M-15 -78 L-4 -78 L-4 -42 L-15 -42Z" /><path d="M15 -78 L4 -78 L4 -42 L15 -42Z" /><rect x="-15" y="-58" width="30" height="3" fill="#e9ecef" /></g>}
        {o.apron && <path d="M-11 -70 L11 -70 L13 -30 L-13 -30Z" fill={o.apron} />}
        {o.coat && <path d="M-15 -78 L-6 -78 L-3 -40 L-15 -40Z M15 -78 L6 -78 L3 -40 L15 -40Z" fill={o.coat} stroke="#e9ecef" strokeWidth=".8" />}
        {o.steth && <path d="M-5 -79 Q-7 -64 0 -60 Q7 -64 5 -79" stroke="#495057" strokeWidth="1.6" fill="none" />}
        {o.overall && <g fill={o.overall}><rect x="-12" y="-62" width="24" height="22" rx="3" /><rect x="-11" y="-80" width="4" height="20" /><rect x="7" y="-80" width="4" height="20" /></g>}
        {o.badge && <circle cx="8" cy="-70" r="2.4" fill={o.badge} />}
        {o.robe && <g><path d="M-15 -80 L15 -80 L22 -2 L-22 -2Z" fill={o.robe} /><path d="M-6 -80 L6 -60 M6 -80 L-2 -66" stroke="#fff" strokeWidth="2" /><rect x="-15" y="-56" width="30" height="7" fill={o.obi || '#fcc419'} /></g>}
        {/* 머리 */}
        <rect x="-3.5" y="-84" width="7" height="6" fill={skin} />
        <circle cx="0" cy="-91" r="11" fill={skin} />
        <Hair hs={hs} c={hair} />
        {o.beard && <path d="M-9 -88 Q0 -76 9 -88 Q9 -82 0 -79 Q-9 -82 -9 -88Z" fill={hair} />}
        <circle cx="-4" cy="-91" r="1.3" fill={OUT} /><circle cx="4" cy="-91" r="1.3" fill={OUT} />
        <path d="M-3 -86 Q0 -84 3 -86" stroke={OUT} strokeWidth="1" fill="none" strokeLinecap="round" />
        {o.glasses && <g stroke={OUT} strokeWidth="1" fill="none"><circle cx="-4.5" cy="-91" r="3.3" /><circle cx="4.5" cy="-91" r="3.3" /><path d="M-1.2 -91 H1.2" /></g>}
        {o.sunglasses && <g fill="#212529"><rect x="-8.5" y="-94" width="7" height="4.5" rx="2" /><rect x="1.5" y="-94" width="7" height="4.5" rx="2" /><rect x="-2" y="-93" width="4" height="1" /></g>}
        {o.goggles && <g><rect x="-10" y="-95" width="20" height="7" rx="3.5" fill="#a5d8ff" opacity=".85" stroke="#495057" strokeWidth=".8" /></g>}
        {o.mask && <rect x="-7" y="-89" width="14" height="7" rx="3" fill="#d0ebff" />}
        <Hat t={o.hat} />
        {o.headset && <path d="M-11 -92 Q-11 -104 0 -104 Q11 -104 11 -92 M11 -92 Q10 -84 4 -84" stroke="#212529" strokeWidth="2" fill="none" />}
        {/* 팔 (앞) */}
        <g transform={armR}>
          <rect x="11" y="-78" width="8" height="34" rx="4" fill={sleeve} />
          <circle cx="15" cy="-43" r="4.2" fill={skin} />
          {o.hold && <g transform={`translate(15 -40) rotate(${lift ? 160 : 40})`}>{o.hold}</g>}
        </g>
        {lift && <g><rect x="-46" y="-112" width="92" height="3" fill="#495057" /><rect x="-46" y="-121" width="8" height="21" rx="2" fill="#212529" /><rect x="38" y="-121" width="8" height="21" rx="2" fill="#212529" /></g>}
      </g>
    </g>
  );
}

function Wheelchair() {
  return <g><circle cx="-2" cy="-17" r="17" fill="none" stroke="#495057" strokeWidth="3" /><circle cx="-2" cy="-17" r="2" fill="#495057" /><rect x="-16" y="-38" width="30" height="5" rx="2" fill="#495057" /><rect x="-18" y="-66" width="4" height="32" fill="#495057" /><circle cx="18" cy="-4" r="4" fill="#495057" /></g>;
}
function Bike() {
  return <g stroke="#e03131" strokeWidth="2.6" fill="none"><circle cx="-26" cy="-14" r="13" stroke="#343a40" /><circle cx="26" cy="-14" r="13" stroke="#343a40" /><path d="M-26 -14 L-6 -14 L8 -36 L-12 -36 Z M8 -36 L26 -14 M-12 -36 L-14 -42 M8 -36 L10 -44 L16 -44" /></g>;
}

// 역할별 옷차림
const P = {
  man: { hs: 'short' },
  woman: { hs: 'long', female: 1 },
  boy: { hs: 'short', scale: 0.66, child: 1 },
  girl: { hs: 'pony', scale: 0.66, female: 1, child: 1, skirt: '#f783ac' },
  kid: { hs: 'short', scale: 0.66, child: 1 },
  bizM: { top: '#2c3e66', bottom: '#2c3e66', shirt: '#fff', tie: '#c92a2a', lapel: '#22314f' },
  bizW: { top: '#495057', bottom: '#495057', skirt: true, shirt: '#fff', lapel: '#3d434a', hs: 'bun', female: 1 },
  chef: { top: '#fff', bottom: '#343a40', apron: '#f1f3f5', hat: 'chef' },
  chefW: { top: '#fff', bottom: '#343a40', apron: '#f1f3f5', hat: 'chef', female: 1, hs: 'bun' },
  student: { top: '#74c0fc', bottom: '#364fc7', backpack: '#e8590c' },
  studentW: { top: '#faa2c1', bottom: '#364fc7', backpack: '#7048e8', hs: 'pony', female: 1 },
  teacherM: { top: '#868e96', bottom: '#343a40', glasses: 1, shirt: '#fff' },
  teacherW: { top: '#b197fc', bottom: '#495057', glasses: 1, hs: 'bob', female: 1, skirt: true },
  pilot: { top: '#1b2a4a', bottom: '#1b2a4a', hat: 'pilot', shirt: '#fff', tie: '#000', badge: '#fcc419' },
  attendant: { top: '#1b2a4a', bottom: '#1b2a4a', skirt: true, hat: 'pilot', hs: 'bun', female: 1, shirt: '#fff' },
  worker: { top: '#5c7cfa', bottom: '#364fc7', vest: '#ff922b', hat: 'hard' },
  workerW: { top: '#5c7cfa', bottom: '#364fc7', vest: '#ff922b', hat: 'hard', hs: 'pony', female: 1 },
  mechanic: { top: '#1971c2', bottom: '#1864ab', overall: '#1864ab', hat: 'cap' },
  doctor: { top: '#a5d8ff', bottom: '#495057', coat: '#ffffff', steth: 1 },
  doctorW: { top: '#a5d8ff', bottom: '#495057', coat: '#ffffff', steth: 1, hs: 'bun', female: 1 },
  nurse: { top: '#96f2d7', bottom: '#96f2d7', hs: 'bun', female: 1 },
  scientist: { top: '#74c0fc', bottom: '#495057', coat: '#ffffff', goggles: 1 },
  scientistW: { top: '#74c0fc', bottom: '#495057', coat: '#ffffff', goggles: 1, hs: 'bun', female: 1 },
  farmer: { top: '#e03131', bottom: '#2f9e44', overall: '#2f9e44', hat: 'straw' },
  farmerW: { top: '#fab005', bottom: '#2f9e44', overall: '#2f9e44', hat: 'straw', hs: 'long', female: 1 },
  police: { top: '#1b2a4a', bottom: '#1b2a4a', hat: 'police', badge: '#fcc419', hs: 'bun', female: 1 },
  fire: { top: '#c92a2a', bottom: '#343a40', hat: 'fire', vest: '#fcc419' },
  oldM: { hair: '#ced4da', hs: 'bald', top: '#a9746e', bottom: '#5c5f66', glasses: 1, cane: 0 },
  oldW: { hair: '#dee2e6', hs: 'bun', top: '#9775fa', bottom: '#5c5f66', skirt: true, female: 1 },
  coder: { top: '#495057', bottom: '#364fc7', headset: 0 },
  coderW: { top: '#ff8787', bottom: '#364fc7', hs: 'long', female: 1 },
  artist: { top: '#fff', bottom: '#5f3dc4', hat: 'beret', apron: '#ffd8a8' },
  singer: { top: '#212529', bottom: '#343a40', hs: 'curly' },
  singerW: { top: '#e64980', bottom: '#212529', hs: 'long', female: 1 },
  runner: { top: '#fa5252', bottom: '#212529', pose: 'run', shoe: '#fff' },
  runnerW: { top: '#20c997', bottom: '#212529', pose: 'run', shoe: '#fff', hs: 'pony', female: 1 },
  yoga: { top: '#63e6be', bottom: '#5f3dc4', pose: 'yoga', hs: 'bun', female: 1 },
  yogaM: { top: '#4dabf7', bottom: '#343a40', pose: 'yoga' },
  lifter: { top: '#495057', bottom: '#212529', pose: 'lift' },
  cyclist: { top: '#fcc419', bottom: '#212529', pose: 'cyclist' },
  surfer: { top: '#15aabf', bottom: '#15aabf', pose: 'surf' },
  swimmer: { top: '#f06595', bottom: '#f06595', hs: 'long', female: 1, skirt: false, sunglasses: 1 },
  wheel: { top: '#748ffc', bottom: '#495057', pose: 'wheel' },
  blind: { top: '#868e96', bottom: '#343a40', sunglasses: 1, cane: 1 },
  bride: { dress: '#ffffff', top: '#fff', hat: 'veil', hs: 'bun', female: 1 },
  groom: { top: '#212529', bottom: '#212529', shirt: '#fff', tie: '#212529', lapel: '#000' },
  beard: { top: '#5c940d', bottom: '#495057', beard: 1 },
  kimono: { robe: '#e64980', obi: '#fcc419', hs: 'bun', female: 1 },
  seller: { top: '#f08c00', bottom: '#495057', apron: '#2b8a3e' },
};
export const PRESETS = P;

// 같은 그룹의 사람마다 다른 색이 나오게
const TOPS = ['#4c6ef5', '#f76707', '#12b886', '#e64980', '#7950f2', '#fab005', '#15aabf', '#e8590c', '#40c057'];
const BOTTOMS = ['#343a40', '#364fc7', '#495057', '#5c3d2e', '#1864ab'];
export function personProps(preset, seed, extra = {}) {
  const base = P[preset] || P.man;
  const r = (n) => Math.abs((seed * 9301 + 49297 * (n + 1)) % 233280) % 1000;
  const o = {
    skin: SKINS[r(1) % SKINS.length],
    hair: HAIRS[r(2) % HAIRS.length],
    top: TOPS[r(3) % TOPS.length],
    bottom: BOTTOMS[r(4) % BOTTOMS.length],
    ...base,
    ...extra,
  };
  if (base.female && !base.skirt && !base.dress && !base.robe && !base.overall && base.skirt !== false && r(5) % 3 === 0 && !base.pose) o.skirt = '#5c7cfa';
  return o;
}
