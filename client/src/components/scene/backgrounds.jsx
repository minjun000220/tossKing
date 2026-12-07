// 장소별 배경 (viewBox 800x500)
export const INDOOR = new Set(['office', 'meeting', 'cafe', 'kitchen', 'restaurant', 'classroom', 'library', 'store', 'home', 'hospital', 'lab', 'gym', 'warehouse', 'airport']);
export const SEA = new Set(['beach', 'harbor']);
export const HORIZON = (s) => (INDOOR.has(s) ? 310 : SEA.has(s) ? 300 : 290);

const W = 800, H = 500;

function Room({ wall, wall2, floor, floor2, base = '#fff', children, planks, tiles, carpet }) {
  return (
    <g>
      <rect width={W} height={310} fill={wall} />
      <rect y={250} width={W} height={60} fill={wall2 || wall} />
      <rect y={310} width={W} height={190} fill={floor} />
      {planks && Array.from({ length: 8 }).map((_, i) => <path key={i} d={`M0 ${330 + i * 24} H800`} stroke={floor2} strokeWidth="2" />)}
      {tiles && <g stroke={floor2} strokeWidth="1.5">{Array.from({ length: 9 }).map((_, i) => <path key={i} d={`M${400 + (i - 4) * 90} 310 L${400 + (i - 4) * 220} 500`} />)}{[340, 380, 435].map((y) => <path key={y} d={`M0 ${y} H800`} />)}</g>}
      {carpet && <rect y={310} width={W} height={190} fill={floor2} opacity=".25" />}
      <rect y={304} width={W} height={8} fill={base} />
      {children}
    </g>
  );
}
const Win = ({ x, y = 50, w = 180, h = 150, sky = '#a5d8ff', city = true, curtain }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} fill="#fff" />
    <rect x={x + 6} y={y + 6} width={w - 12} height={h - 12} fill={sky} />
    {city && <g fill="#91a7ff" opacity=".7">{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={x + 10 + i * (w - 20) / 5} y={y + h - 30 - (i % 3) * 24 - 20} width={(w - 20) / 5 - 4} height={(i % 3) * 24 + 44} />)}</g>}
    <path d={`M${x + w / 2} ${y + 6} V${y + h - 6} M${x + 6} ${y + h / 2} H${x + w - 6}`} stroke="#fff" strokeWidth="5" />
    {curtain && <><path d={`M${x - 10} ${y - 8} h36 q-10 ${h / 2} 4 ${h + 16} h-40Z`} fill={curtain} /><path d={`M${x + w + 10} ${y - 8} h-36 q10 ${h / 2} -4 ${h + 16} h40Z`} fill={curtain} /></>}
  </g>
);
const Sky = ({ top = '#a5d8ff', bot = '#e7f5ff', id }) => (
  <>
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top} /><stop offset="1" stopColor={bot} /></linearGradient></defs>
    <rect width={W} height={320} fill={`url(#${id})`} />
  </>
);
const Clouds = () => <g fill="#fff" opacity=".9"><ellipse cx="140" cy="70" rx="46" ry="16" /><ellipse cx="170" cy="60" rx="30" ry="14" /><ellipse cx="560" cy="50" rx="40" ry="13" /><ellipse cx="590" cy="44" rx="26" ry="11" /></g>;
const Hills = ({ c = '#b2f2bb', y = 290 }) => <path d={`M0 ${y} Q120 ${y - 60} 250 ${y - 20} Q380 ${y - 70} 520 ${y - 25} Q660 ${y - 60} 800 ${y - 15} V${y + 10} H0Z`} fill={c} />;
const Shelves = ({ x, w, rows = 4, y = 70, colors = ['#e8590c', '#4263eb', '#2f9e44', '#fab005', '#ae3ec9'] }) => (
  <g>
    <rect x={x} y={y} width={w} height={304 - y} fill="#a0522d" />
    {Array.from({ length: rows }).map((_, r) => {
      const hh = (304 - y - 10) / rows;
      return <g key={r}><rect x={x + 6} y={y + 6 + r * hh} width={w - 12} height={hh - 8} fill="#f8f0e3" />{Array.from({ length: Math.floor((w - 16) / 9) }).map((_, k) => <rect key={k} x={x + 8 + k * 9} y={y + 10 + r * hh + (k % 3) * 3} width="7" height={hh - 14 - (k % 3) * 3} fill={colors[(k + r) % colors.length]} />)}</g>;
    })}
  </g>
);

export default function Background({ setting, id = 'bg' }) {
  switch (setting) {
    case 'office':
      return <Room wall="#e7f5ff" wall2="#d0ebff" floor="#ced4da" floor2="#adb5bd" carpet><Win x={70} /><Win x={300} /><Win x={530} /><rect x={0} y={0} width={W} height={16} fill="#f1f3f5" /></Room>;
    case 'meeting':
      return <Room wall="#edf2ff" wall2="#dbe4ff" floor="#5c677d" floor2="#4c566a" carpet><Win x={560} w={200} /><rect x={0} y={0} width={W} height={16} fill="#f8f9fa" />{[60, 200, 340].map((x) => <rect key={x} x={x} y={40} width="4" height="250" fill="#dbe4ff" />)}</Room>;
    case 'cafe':
      return <Room wall="#fff4e6" wall2="#e8a87c" floor="#c08452" floor2="#a0522d" planks base="#8b4513">
        {Array.from({ length: 5 }).map((_, r) => Array.from({ length: 21 }).map((__, k) => <rect key={`${r}-${k}`} x={k * 40 - (r % 2) * 20} y={252 + r * 11.6} width="38" height="10" fill="#d9825b" />))}
        <Win x={480} w={240} h={170} curtain="#ffa94d" />
        <rect x={60} y={60} width={160} height={90} rx="6" fill="#343a40" /><path d="M78 84 H160 M78 104 H190 M78 124 H150" stroke="#fff" strokeWidth="3" opacity=".8" />
      </Room>;
    case 'kitchen':
      return <Room wall="#fff9db" floor="#e9ecef" floor2="#ced4da" tiles>
        {Array.from({ length: 6 }).map((_, r) => Array.from({ length: 20 }).map((__, k) => <rect key={`${r}-${k}`} x={k * 40 + 1} y={150 + r * 26 + 1} width="38" height="24" fill="#e3fafc" />))}
        <rect x={0} y={20} width={W} height={110} fill="#91a7ff" />{[0, 1, 2, 3, 4, 5, 6].map((i) => <g key={i}><rect x={8 + i * 114} y={28} width="106" height="94" fill="#a5b4fc" /><rect x={56 + i * 114} y={100} width="10" height="4" fill="#495057" /></g>)}
        <rect x={0} y={252} width={W} height={58} fill="#adb5bd" /><rect x={0} y={248} width={W} height={8} fill="#868e96" />
      </Room>;
    case 'restaurant':
      return <Room wall="#fff0f6" wall2="#a0522d" floor="#8b5a2b" floor2="#6f4518" planks base="#5c3d2e">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={i * 100 + 10} y={258} width="80" height="44" fill="#8b4513" />)}
        <rect x={80} y={60} width={110} height={80} fill="#fff" stroke="#a0522d" strokeWidth="6" /><circle cx={135} cy={100} r={22} fill="#ffc9c9" />
        <Win x={480} w={220} h={150} sky="#364fc7" city={false} curtain="#c92a2a" />
        <g fill="#fff9db">{[560, 620, 680].map((x) => <circle key={x} cx={x} cy={80} r="3" />)}</g>
      </Room>;
    case 'classroom':
      return <Room wall="#f4fce3" wall2="#e9fac8" floor="#d8b48a" floor2="#c09a6b" planks>
        <Win x={600} w={160} h={160} />
        <rect x={40} y={40} width="40" height="56" fill="#fff" stroke="#ced4da" /><rect x={96} y={40} width="40" height="56" fill="#fff" stroke="#ced4da" />
      </Room>;
    case 'library':
      return <Room wall="#fff4e6" floor="#c9a27e" floor2="#b08968" planks><Shelves x={20} w={240} /><Shelves x={280} w={240} /><Shelves x={540} w={240} /></Room>;
    case 'store':
      return <Room wall="#f8f0fc" wall2="#f3d9fa" floor="#f1f3f5" floor2="#dee2e6" tiles>
        {[0, 1, 2, 3].map((i) => <g key={i}><rect x={20 + i * 196} y={110} width="180" height="194" fill="#fff" stroke="#dee2e6" />{[0, 1, 2].map((r) => <g key={r}><rect x={20 + i * 196} y={170 + r * 46} width="180" height="5" fill="#adb5bd" />{Array.from({ length: 9 }).map((_, k) => <rect key={k} x={28 + i * 196 + k * 19} y={140 + r * 46} width="15" height="30" rx="2" fill={['#ff8787', '#ffd43b', '#69db7c', '#74c0fc', '#b197fc'][(k + r + i) % 5]} />)}</g>)}</g>)}
        <rect x={0} y={30} width={W} height={50} fill="#be4bdb" /><text x="400" y="65" fontSize="28" fontWeight="800" fill="#fff" textAnchor="middle" letterSpacing="6">MARKET</text>
      </Room>;
    case 'home':
      return <Room wall="#fff4e6" wall2="#ffe8cc" floor="#c08452" floor2="#a0522d" planks base="#fff">
        {Array.from({ length: 14 }).map((_, i) => <path key={i} d={`M${i * 60 + 30} 0 V250`} stroke="#ffe8cc" strokeWidth="14" />)}
        <Win x={300} w={200} h={160} curtain="#74c0fc" city={false} />
        <rect x={80} y={90} width="70" height="56" fill="#fff" stroke="#a0522d" strokeWidth="4" /><circle cx={115} cy={118} r="14" fill="#ffd43b" />
      </Room>;
    case 'hospital':
      return <Room wall="#e6fcf5" wall2="#c3fae8" floor="#f1f3f5" floor2="#dee2e6" tiles>
        <rect x={0} y={236} width={W} height={8} fill="#63e6be" /><Win x={540} w={200} h={140} />
        <rect x={80} y={60} width="140" height="100" fill="#fff" stroke="#ced4da" /><path d="M150 80 V140 M120 110 H180" stroke="#fa5252" strokeWidth="14" />
      </Room>;
    case 'lab':
      return <Room wall="#e3fafc" wall2="#c5f6fa" floor="#dee2e6" floor2="#ced4da" tiles>
        {[0, 1, 2, 3].map((i) => <g key={i}><rect x={20 + i * 196} y={40} width="180" height="90" fill="#fff" stroke="#ced4da" /><path d={`M${110 + i * 196} 40 V130`} stroke="#ced4da" />{[0, 1, 2, 3].map((k) => <rect key={k} x={36 + i * 196 + k * 38} y={98} width="10" height="26" rx="4" fill={['#3bc9db', '#ff8787', '#69db7c', '#ffd43b'][k]} opacity=".8" />)}</g>)}
        <rect x={0} y={250} width={W} height={56} fill="#ced4da" /><rect x={0} y={246} width={W} height={8} fill="#868e96" />
      </Room>;
    case 'gym':
      return <Room wall="#f3f0ff" wall2="#e5dbff" floor="#495057" floor2="#343a40" carpet base="#7950f2">
        <rect x={0} y={60} width={W} height={50} fill="#7950f2" /><text x="400" y="96" fontSize="30" fontWeight="900" fill="#fff" textAnchor="middle" letterSpacing="10">FITNESS</text>
        <Win x={580} y={130} w={180} h={110} />
      </Room>;
    case 'warehouse':
      return <Room wall="#dee2e6" wall2="#ced4da" floor="#adb5bd" floor2="#fcc419" base="#868e96">
        {Array.from({ length: 27 }).map((_, i) => <path key={i} d={`M${i * 30} 0 V300`} stroke="#ced4da" strokeWidth="6" />)}
        {[0, 1].map((i) => <g key={i}><path d={`M${30 + i * 470} 304 V60 M${300 + i * 470} 304 V60`} stroke="#1c7ed6" strokeWidth="6" />{[0, 1, 2, 3].map((r) => <g key={r}><rect x={30 + i * 470} y={300 - r * 62} width={i ? 30 : 270} height="6" fill="#fd7e14" />{(i ? [0] : [0, 1, 2, 3, 4]).map((k) => <rect key={k} x={42 + i * 470 + k * 52} y={260 - r * 62} width="44" height="40" fill="#d9a066" stroke="#c08452" />)}</g>)}</g>)}
        <path d="M0 470 H800" stroke="#fcc419" strokeWidth="6" strokeDasharray="30 20" />
      </Room>;
    case 'airport':
      return <Room wall="#e7f5ff" wall2="#e7f5ff" floor="#e9ecef" floor2="#dee2e6" tiles base="#adb5bd">
        <rect x={0} y={30} width={W} height={220} fill="#a5d8ff" /><rect x={0} y={200} width={W} height={50} fill="#868e96" /><path d="M0 225 H800" stroke="#fff" strokeWidth="3" strokeDasharray="30 20" />
        {Array.from({ length: 9 }).map((_, i) => <rect key={i} x={i * 100 - 4} y={30} width="8" height="222" fill="#dee2e6" />)}
        <rect x={0} y={20} width={W} height={14} fill="#adb5bd" /><rect x={260} y={40} width={280} height={40} rx="4" fill="#212529" /><text x="400" y="67" fontSize="18" fontWeight="800" fill="#fcc419" textAnchor="middle" letterSpacing="3">DEPARTURES</text>
      </Room>;
    case 'park':
      return <g><Sky id={id} top="#74c0fc" bot="#d0ebff" /><Clouds /><Hills /><rect y={290} width={W} height={210} fill="#8ce99a" /><path d="M320 500 Q380 380 420 290 L470 290 Q470 380 560 500Z" fill="#e9d8a6" /><g fill="#69db7c">{Array.from({ length: 30 }).map((_, i) => <path key={i} d={`M${(i * 53) % 800} ${310 + (i * 37) % 180} l3 -8 l3 8`} />)}</g></g>;
    case 'garden':
      return <g><Sky id={id} top="#91d5ff" bot="#e7f5ff" /><Clouds /><Hills c="#c3fae8" /><rect y={290} width={W} height={210} fill="#94d82d" opacity=".75" />
        <g fill="#fff">{Array.from({ length: 27 }).map((_, i) => <path key={i} d={`M${i * 30 + 4} 296 V250 l6 -8 l6 8 V296Z`} />)}<rect y={262} width={W} height="6" /><rect y={282} width={W} height="6" /></g>
        <path d="M0 420 Q400 380 800 440 V500 H0Z" fill="#c9a27e" opacity=".5" /></g>;
    case 'street':
      return <g><Sky id={id} top="#a5d8ff" bot="#e7f5ff" /><g fill="#bac8ff">{[[0, 150, 90], [100, 90, 70], [180, 180, 100], [290, 120, 80], [380, 200, 110], [500, 110, 70], [580, 170, 100], [690, 130, 110]].map(([x, h, w]) => <rect key={x} x={x} y={290 - h} width={w} height={h} />)}</g>
        <rect y={290} width={W} height={60} fill="#dee2e6" /><rect y={346} width={W} height={8} fill="#adb5bd" /><rect y={354} width={W} height={146} fill="#868e96" /><path d="M0 430 H800" stroke="#fff" strokeWidth="5" strokeDasharray="40 30" />{[60, 260, 460, 660].map((x) => <rect key={x} x={x} y={360} width="12" height="60" fill="#fff" opacity=".0" />)}</g>;
    case 'construction':
      return <g><Sky id={id} top="#ffd8a8" bot="#fff4e6" /><Clouds /><g fill="#ced4da">{[[40, 120], [600, 160], [700, 100]].map(([x, h]) => <rect key={x} x={x} y={290 - h} width="90" height={h} />)}</g>
        <rect y={290} width={W} height={210} fill="#d8b48a" /><g fill="#c09a6b">{Array.from({ length: 24 }).map((_, i) => <ellipse key={i} cx={(i * 97) % 800} cy={320 + (i * 41) % 170} rx="10" ry="3" />)}</g>
        <g>{Array.from({ length: 16 }).map((_, i) => <rect key={i} x={i * 52} y={264} width="48" height="28" fill={i % 2 ? '#fff' : '#ff922b'} opacity=".9" />)}</g></g>;
    case 'beach':
      return <g><Sky id={id} top="#4dabf7" bot="#d0ebff" /><Clouds /><rect y={200} width={W} height={100} fill="#3bc9db" /><path d="M0 230 Q200 222 400 230 T800 230" stroke="#fff" strokeWidth="2" fill="none" opacity=".6" /><path d="M0 300 Q200 280 400 296 T800 292 V500 H0Z" fill="#ffe8a3" /><path d="M0 300 Q200 280 400 296 T800 292" stroke="#fff" strokeWidth="6" fill="none" /></g>;
    case 'harbor':
      return <g><Sky id={id} top="#a5d8ff" bot="#e7f5ff" /><rect y={200} width={W} height={110} fill="#1c7ed6" /><path d="M0 240 Q200 232 400 240 T800 240" stroke="#74c0fc" strokeWidth="3" fill="none" /><rect y={300} width={W} height={200} fill="#adb5bd" /><rect y={296} width={W} height={10} fill="#495057" />{Array.from({ length: 10 }).map((_, i) => <rect key={i} x={i * 84 + 20} y={290} width="12" height="14" fill="#343a40" />)}</g>;
    case 'market':
      return <g><Sky id={id} top="#ffe066" bot="#fff9db" /><g fill="#ffd8a8">{[[0, 100], [140, 150], [320, 120], [500, 160], [660, 110]].map(([x, h]) => <rect key={x} x={x} y={290 - h} width="140" height={h} />)}</g>
        <rect y={290} width={W} height={210} fill="#d8c3a5" /><g stroke="#c9b08a" strokeWidth="2">{Array.from({ length: 8 }).map((_, i) => <path key={i} d={`M0 ${310 + i * 26} H800`} />)}</g></g>;
    case 'station':
      return <g><Sky id={id} top="#ced4da" bot="#f1f3f5" /><rect y={0} width={W} height={36} fill="#495057" />{[100, 300, 500, 700].map((x) => <rect key={x} x={x - 5} y={36} width="10" height="260" fill="#868e96" />)}
        <rect y={240} width={W} height={50} fill="#868e96" /><path d="M0 258 H800 M0 276 H800" stroke="#495057" strokeWidth="4" />
        <rect y={290} width={W} height={210} fill="#ced4da" /><rect y={292} width={W} height={10} fill="#fcc419" /></g>;
    default:
      return <Room wall="#f1f3f5" floor="#dee2e6" floor2="#ced4da" />;
  }
}
