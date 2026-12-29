// 영어 문장을 "실제로 들리는 대로" 한글로 적는 엔진.
// 표준 외래어 표기법(워터, 왓 아 유)이 아니라 미국식 연음을 따른다 (워럴, 와러유).
// 단계: 단어 → 음소(CMU 발음 사전) → 문장 속 소리 변화(연음, t→ㄹ, 탈락) → 한글 음절
import { dictionary } from 'cmu-pronouncing-dictionary';
import { numberToWords } from './numbers.js';

const VOWEL = /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)/;
const isV = (p) => !!p && VOWEL.test(p);
const base = (p) => p.replace(/\d/, '');
const stress = (p) => (/\d$/.test(p) ? Number(p.at(-1)) : -1);
const ph = (s) => s.split(' ');

// 자주 붙어 다녀서 통째로 굳어진 소리. 앞에서부터 가장 긴 것을 고른다.
const CHUNKS = {
  'what are you': 'W AA1 DX AH0 Y UW0', 'what do you': 'W AA1 DX AH0 Y UW0', 'what did you': 'W AA1 T D IH0 JH UW0',
  'how are you': 'HH AW1 ER0 Y UW0', 'nice to': 'N AY1 S T AH0', 'meet you': 'M IY1 CH UW0',
  'want to': 'W AO1 N AH0', 
  'got to': 'G AA1 DX AH0', 'have to': 'HH AE1 F T AH0', 'has to': 'HH AE1 S T AH0', 'used to': 'Y UW1 S T AH0',
  "don't know": 'D OW1 N N OW1', 'let me': 'L EH1 M IY0', 'give me': 'G IH1 M IY0',
  'a lot of': 'AH0 L AA1 DX AH0 V', 'kind of': 'K AY1 N D AH0 V', 'out of': 'AW1 DX AH0 V',
  'thank you': 'TH AE1 NG K Y UW0', 'of course': 'AH0 V K AO1 R S',
};
// "going to" 는 뒤에 동사가 올 때만 거너. 장소(the, my ...)면 원래 소리.
const PLACE_NEXT = new Set(['the', 'a', 'an', 'my', 'your', 'his', 'her', 'our', 'their', 'this', 'that', 'work', 'school', 'church', 'bed', 'seoul', 'korea', 'japan', 'china', 'america', 'london', 'paris', '']);

const OVERRIDE = {
  coffee: 'K AO1 F IY0', what: 'W AA1 T', your: 'Y ER0', "you're": 'Y ER0', the: 'DH AH0', a: 'AH0',
  of: 'AH0 V', for: 'F ER0', or: 'ER0', and: 'AE0 N D', to: 'T AH0', i: 'AY1', with: 'W IH0 DH',
  "i'm": 'AY1 M', record: 'R EH1 K ER0 D', live: 'L IH1 V', read: 'R IY1 D', use: 'Y UW1 Z', close: 'K L OW1 Z',
  every: 'EH1 V R IY0', really: 'R IH1 L IY0', ok: 'OW1 K EY1', okay: 'OW1 K EY1', restaurant: 'R EH1 S T R AA0 N T',
  comfortable: 'K AH1 M F T ER0 B AH0 L', interesting: 'IH1 N T R AH0 S T IH0 NG', our: 'AW1 ER0', just: 'JH AH1 S T',
  yeah: 'Y EH1 AA0', kimchi: 'K IH1 M CH IY0', seoul: 'S OW1 L', bibimbap: 'B IY1 B IH0 M B AA2 P', bulgogi: 'B UH0 L G OW1 G IY0', wifi: 'W AY1 F AY2',
};

const LETTERS = 'EY1|B IY1|S IY1|D IY1|IY1|EH1 F|JH IY1|EY1 CH|AY1|JH EY1|K EY1|EH1 L|EH1 M|EH1 N|OW1|P IY1|K Y UW1|AA1 R|EH1 S|T IY1|Y UW1|V IY1|D AH1 B AH0 L Y UW0|EH1 K S|W AY1|Z IY1'.split('|');

// 사전에 없는 단어(이름, 신조어)용 철자 규칙
const SPELL = [
  ['tion', 'SH AH0 N'], ['sion', 'ZH AH0 N'], ['ight', 'AY1 T'], ['ough', 'AO1'], ['eau', 'OW1'], ['tch', 'CH'], ['sch', 'S K'],
  ['ch', 'CH'], ['sh', 'SH'], ['th', 'TH'], ['ph', 'F'], ['wh', 'W'], ['ck', 'K'], ['ng', 'NG'], ['qu', 'K W'], ['dg', 'JH'],
  ['ee', 'IY1'], ['ea', 'IY1'], ['oo', 'UW1'], ['ou', 'AW1'], ['ow', 'OW1'], ['oa', 'OW1'], ['ai', 'EY1'], ['ay', 'EY1'], ['ey', 'IY0'],
  ['au', 'AO1'], ['aw', 'AO1'], ['oi', 'OY1'], ['oy', 'OY1'], ['eo', 'AH1'], ['eu', 'UW1'], ['ie', 'IY1'], ['ew', 'UW1'],
  ['ar', 'AA1 R'], ['or', 'AO1 R'], ['er', 'ER0'], ['ir', 'ER1'], ['ur', 'ER1'],
  ['a', 'AA1'], ['b', 'B'], ['c', 'K'], ['d', 'D'], ['e', 'EH1'], ['f', 'F'], ['g', 'G'], ['h', 'HH'], ['i', 'IH1'], ['j', 'JH'], ['k', 'K'],
  ['l', 'L'], ['m', 'M'], ['n', 'N'], ['o', 'OW1'], ['p', 'P'], ['q', 'K'], ['r', 'R'], ['s', 'S'], ['t', 'T'], ['u', 'UW1'], ['v', 'V'], ['w', 'W'], ['x', 'K S'], ['y', 'IY0'], ['z', 'Z'],
];

const has = (w) => Object.hasOwn(dictionary, w);
const known = (w) => (Object.hasOwn(OVERRIDE, w) ? ph(OVERRIDE[w]) : has(w) ? ph(dictionary[w]) : null);

function plural(p) {
  const e = base(p.at(-1));
  if (['S', 'Z', 'SH', 'CH', 'JH', 'ZH'].includes(e)) return [...p, 'IH0', 'Z'];
  return [...p, ['P', 'T', 'K', 'F', 'TH'].includes(e) ? 'S' : 'Z'];
}

export function wordPhonemes(raw) {
  const w = raw.toLowerCase();
  let p = known(w);
  if (p) return p;
  if (/^[A-Z]{2,5}$/.test(raw)) return [...raw].flatMap((c) => ph(LETTERS[c.charCodeAt(0) - 65]));
  if (/'s$/.test(w)) return plural(wordPhonemes(w.slice(0, -2)));
  if (w.endsWith("'")) return wordPhonemes(w.slice(0, -1));
  if (w.endsWith('s') && (p = known(w.slice(0, -1)))) return plural(p);
  if (w.endsWith('ing') && (p = known(w.slice(0, -3)) || known(`${w.slice(0, -3)}e`))) return [...p, 'IH0', 'NG'];
  if (w.endsWith('ly') && (p = known(w.slice(0, -2)))) return [...p, 'L', 'IY0'];
  for (let i = w.length - 4; i >= 4; i--) { // 합성어: smartglasses → smart + glasses
    const a = known(w.slice(0, i)); const b = known(w.slice(i));
    if (a && b) return [...a, ...b];
  }
  const out = [];
  let s = w.replace(/[^a-z]/g, '').replace(/([b-df-hj-np-tv-z])\1/g, '$1').replace(/([b-df-hj-np-tv-z])e$/, '$1');
  while (s) {
    const [k, v] = SPELL.find(([x]) => s.startsWith(x));
    out.push(...ph(v));
    s = s.slice(k.length);
  }
  return out;
}

const STARTS_V = (w) => !!w && isV(w.p[0]);

// 구두점 사이의 단어 묶음 하나를 음소 단어열로
function phrase(words) {
  const out = [];
  for (let i = 0; i < words.length;) {
    const low = words.map((w) => w.toLowerCase());
    if (low[i] === 'going' && low[i + 1] === 'to' && !PLACE_NEXT.has(low[i + 2] ?? '')) { out.push({ w: 'gonna', p: ph('G AH1 N AH0') }); i += 2; continue; }
    let hit = 0;
    for (let n = 4; n >= 2; n--) {
      const key = low.slice(i, i + n).join(' ');
      if (n <= low.length - i && Object.hasOwn(CHUNKS, key)) { out.push({ w: key, p: ph(CHUNKS[key]) }); hit = n; break; }
    }
    if (hit) { i += hit; continue; }
    out.push({ w: low[i], p: [...wordPhonemes(words[i])] });
    i += 1;
  }
  out.forEach((x, i) => {
    const next = out[i + 1]; const last = !next; const first = i === 0;
    if (x.w === 'the' && STARTS_V(next)) x.p = ph('DH IY0');
    if (x.w === 'to' && (last || STARTS_V(next))) x.p = ph('T UW0');
    if (x.w === 'for' && last) x.p = ph('F AO1 R');
    if (x.w === 'are') x.p = ph(first || last ? 'AA1 R' : 'ER0');
    if (x.w === 'can' && !first && !last) x.p = ph('K AH0 N');
    if (!first && ['he', 'him', 'her', 'his'].includes(x.w) && !isV(out[i - 1].p.at(-1))) x.p = x.p.slice(1);
  });
  return out;
}

// 단어 경계를 넘나드는 소리 변화. join=true 면 앞 단어에 붙여 쓴다.
function connect(ws) {
  for (let i = 0; i < ws.length; i++) {
    const a = ws[i].p; const b = ws[i + 1]?.p;
    for (let k = 0; k < a.length - 1; k++) { // it's → 잇츠, sounds → 싸운즈
      if (a[k] === 'T' && a[k + 1] === 'S' && !isV(a[k + 2])) a.splice(k, 2, 'TS');
      else if (a[k] === 'D' && a[k + 1] === 'Z' && !isV(a[k + 2])) a.splice(k, 1);
    }
    // 단어 안: t/d 가 모음 사이 + 뒤 모음이 약하면 ㄹ 소리, nt 뒤 약한 모음이면 t 탈락
    for (let k = 1; k < a.length - 1; k++) {
      if (!isV(a[k + 1]) || !(stress(a[k + 1]) === 0 || a[k + 1] === 'IY2')) continue;
      if (/^(AH|IH)0$/.test(a[k + 1]) && a[k + 2] === 'N' && a[k - 1] !== 'N') continue; // didn't → 디든, button → 버튼
      const prev = base(a[k - 1]);
      if ((a[k] === 'T' || a[k] === 'D') && (isV(a[k - 1]) || prev === 'R')) a[k] = 'DX';
      else if (a[k] === 'T' && prev === 'N' && isV(a[k - 2])) a.splice(k, 1);
    }
    if (!b || !b.length) continue;
    const end = a.at(-1); const pre = a.at(-2);
    if (b[0] === 'Y' && ['T', 'D', 'S', 'Z'].includes(end)) { // did you → 디쥬
      a[a.length - 1] = { T: 'CH', D: 'JH', S: 'SH', Z: 'ZH' }[end];
      b.shift();
      ws[i + 1].join = true;
    } else if (isV(b[0]) && !isV(end) && !['NG', 'R'].includes(end)) {
      if ((end === 'T' || end === 'D') && (isV(pre) || pre === 'R')) a[a.length - 1] = 'DX';
      ws[i + 1].join = true;
    } else if (ws[i].w === "can't") {
      // 원어민은 t 를 거의 삼키지만, 한글로 읽으면 can(할 수 있다)으로 들려 뜻이 반대가 된다. 캔트 로 남긴다.
    } else if (!isV(b[0])) {
      if ((end === 'T' || end === 'D') && pre && !isV(pre) && !['R', 'L'].includes(pre) && a.length > 2) a.pop(); // just go → 저스 고우
      else if (!['P', 'T', 'K'].includes(b[0]) && a.at(-1) === b[0] && !['CH', 'JH'].includes(b[0]) && a.length > 1) a.pop(); // 같은 소리 겹침
    }
  }
  return ws;
}

// ---------- 한글 조립 ----------
const L = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const V = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const T = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const compose = (s) => String.fromCharCode(0xac00 + (L.indexOf(s.l) * 21 + V.indexOf(s.v)) * 28 + Math.max(0, T.indexOf(s.t || ' ')));

const NUC = { AA: 'ㅏ', AE: 'ㅐ', AH: 'ㅓ', AO: 'ㅓ', AW: 'ㅏㅜ', AY: 'ㅏㅣ', EH: 'ㅔ', ER: 'ㅓ', EY: 'ㅔㅣ', IH: 'ㅣ', IY: 'ㅣ', OW: 'ㅗㅜ', OY: 'ㅗㅣ', UH: 'ㅜ', UW: 'ㅜ' };
const ONSET = { P: 'ㅍ', B: 'ㅂ', T: 'ㅌ', D: 'ㄷ', K: 'ㅋ', G: 'ㄱ', F: 'ㅍ', V: 'ㅂ', TH: 'ㄸ', DH: 'ㄷ', S: 'ㅆ', Z: 'ㅈ', SH: 'ㅅ', ZH: 'ㅈ', CH: 'ㅊ', JH: 'ㅈ', HH: 'ㅎ', M: 'ㅁ', N: 'ㄴ', NG: 'ㅇ', L: 'ㄹ', R: 'ㄹ', DX: 'ㄹ', TS: 'ㅉ' };
const CODA = { M: 'ㅁ', N: 'ㄴ', NG: 'ㅇ', L: 'ㄹ' };
const STOP = { P: 'ㅂ', T: 'ㅅ', K: 'ㄱ' };
const Y = { ㅏ: 'ㅑ', ㅐ: 'ㅒ', ㅓ: 'ㅕ', ㅔ: 'ㅖ', ㅗ: 'ㅛ', ㅜ: 'ㅠ' };
const W = { ㅏ: 'ㅘ', ㅐ: 'ㅙ', ㅓ: 'ㅝ', ㅔ: 'ㅞ', ㅣ: 'ㅟ', ㅗ: 'ㅝ' };
const TENSE = { P: 'ㅃ', T: 'ㄸ', K: 'ㄲ' };

export function toHangul(p) {
  const out = [];
  let i = 0;
  const lone = (c, next) => { // 모음 없이 남은 자음
    if (c === 'T' && next === 'R') return { l: 'ㅊ', v: 'ㅠ' };
    if (c === 'D' && next === 'R') return { l: 'ㅈ', v: 'ㅠ' };
    if (c === 'SH') return { l: 'ㅅ', v: 'ㅟ' };
    if (c === 'CH' || c === 'JH' || c === 'ZH') return { l: ONSET[c], v: 'ㅣ' };
    if (c === 'TS') return { l: 'ㅊ', v: 'ㅡ' };
    if (c === 'TH' && next === 'R') return { l: 'ㅆ', v: 'ㅡ' };
    if (c === 'S' || c === 'TH') return { l: 'ㅅ', v: 'ㅡ' };
    if (c === 'HH' || c === 'W' || c === 'Y') return null;
    return { l: ONSET[c], v: 'ㅡ' };
  };
  const short = new Set(['AA', 'AE', 'AH', 'AO', 'EH', 'IH', 'UH']);
  while (i < p.length) {
    const c = base(p[i]);
    const prevV = i > 0 && isV(p[i - 1]);
    if (!isV(c)) {
      const n1 = p[i + 1]; const n2 = p[i + 2];
      const glide = (n1 === 'W' || n1 === 'Y') && isV(n2);
      const onset = isV(n1) || (glide && (n1 === 'Y' || ['K', 'G', 'HH'].includes(c)));
      const syl = out.at(-1);
      if (onset || ((c === 'W' || c === 'Y') && isV(n1))) {
        if (c === 'L' && syl && !syl.t && i > 0) syl.t = 'ㄹ'; // 모음 사이 L 은 ㄹㄹ (헐로우)
        const g = c === 'W' || c === 'Y' ? c : glide ? n1 : null;
        i += g && c !== g ? 2 : 1;
        vowel(p[i], c === g ? null : c, g);
        i += 1;
        continue;
      }
      if (c === 'TS' && syl && prevV && !syl.t) syl.t = 'ㅅ';
      if (c === 'R' && syl && prevV) {
        const v = base(p[i - 1]);
        if ((v === 'AO' || v === 'AA') && p[i + 1]) { if (v === 'AO') syl.v = 'ㅗ'; syl.t = 'ㄹ'; } else {
          if (v === 'AO') syl.v = 'ㅗ';
          if (v === 'AA' && syl.l === 'ㅇ') syl.t = 'ㄹ';
          else out.push({ l: 'ㅇ', v: v === 'AA' ? 'ㅏ' : 'ㅓ', t: 'ㄹ' });
        }
      } else if (c === 'L' && syl?.t === 'ㄹ') { /* girl → 걸 */
      } else if ((c === 'N' || c === 'M') && syl?.t === 'ㄹ' && ['ER', 'R'].includes(base(p[i - 1]))) syl.t = CODA[c]; // turn → 턴
      else if (CODA[c] && syl && !syl.t && (prevV || (c === 'L' && !syl.t))) syl.t = CODA[c];
      else if (STOP[c] && syl && prevV && !syl.t && !(c === 'T' && n1 === 'R')) syl.t = STOP[c];
      else if (c === 'D' && prevV && base(p[i - 1]) === 'UH' && !syl.t) syl.t = 'ㅅ';
      else if ((c === 'B' || c === 'G') && prevV && !syl.t && !n1 && short.has(base(p[i - 1]))) syl.t = c === 'B' ? 'ㅂ' : 'ㄱ';
      else { const s = lone(c, n1); if (s) out.push(s); }
      i += 1;
      continue;
    }
    vowel(p[i], null, null);
    i += 1;
  }
  return out.map(compose).join('');

  function vowel(v, c, g) {
    const b = base(v); const next = p[i + 1];
    let [n, off] = [...NUC[b]];
    if (b === 'AO' && next && base(next) === 'R') n = 'ㅗ';
    if (b === 'AH' && stress(v) === 0 && next === 'L' && !p[i + 2] && c && !['L', 'R'].includes(c)) n = 'ㅡ'; // people → 피플
    if (b === 'AH' && stress(v) === 0 && next === 'N' && (c === 'T' || c === 'D')) n = 'ㅡ'; // button → 버튼
    if (b === 'OW' && isV(next)) off = null; // going → 고잉
    let l = c ? ONSET[c] : 'ㅇ';
    if (c && TENSE[c] && p[i - 2] === 'S' && !g && stress(v) > 0) l = TENSE[c]; // stop → 스땁
    if (g === 'W') n = W[n] || n;
    else if (g === 'Y') n = Y[n] || n;
    else if ((c === 'CH' || c === 'JH') && b === 'UW') n = 'ㅠ'; // did you → 디쥬
    else if (c === 'SH') n = n === 'ㅣ' ? 'ㅟ' : Y[n] || n;
    else if (c === 'R' && 'ㅏㅓㅔㅐㅣ'.includes(n)) n = W[n]; // R 은 입술을 모은 소리 (롸잇)
    out.push({ l, v: n });
    if (off) out.push({ l: 'ㅇ', v: off });
    if (b === 'ER') { if (!isV(next)) out.at(-1).t = 'ㄹ'; else p.splice(i + 1, 0, 'R'); }
  }
}

const TOKEN = /[A-Za-z]+(?:['’][A-Za-z]+)*['’]?|\$?\d[\d,]*(?:\.\d+)?%?(?:st|nd|rd|th)?|[.,!?;:—…]/g;

export function pronounce(text) {
  const src = String(text || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'")
    .replace(/(\d{1,2}):(\d{2})/g, (_, h, m) => (m === '00' ? `${h} o'clock` : `${h} ${m[0] === '0' ? `oh ${m[1]}` : m}`));
  const parts = []; let words = [];
  const flush = (mark = '') => { if (words.length) parts.push({ words, mark }); else if (mark && parts.length && !parts.at(-1).mark) parts.at(-1).mark = mark; words = []; };
  for (const t of src.match(TOKEN) || []) {
    if (/^[.,!?;:—…]$/.test(t)) flush('.!?,'.includes(t) ? t : ',');
    else if (/\d/.test(t)) words.push(...numberToWords(t));
    else words.push(t);
  }
  flush();
  return parts.map(({ words: ws, mark }) => {
    const groups = [];
    for (const w of connect(phrase(ws))) {
      if (w.join && groups.length && groups.at(-1).n < 3) { groups.at(-1).p.push(...w.p); groups.at(-1).n += 1; } else if (w.join && groups.length) {
        // 너무 길게 붙으면 읽기 어려워서 끊되, 넘어온 자음은 다음 덩어리로 옮긴다
        const c = groups.at(-1).p.pop();
        groups.push({ p: [c, ...w.p], n: 1 });
      } else groups.push({ p: [...w.p], n: 1 });
    }
    return groups.map((g) => toHangul(g.p)).join(' ') + mark;
  }).join(' ').trim();
}
