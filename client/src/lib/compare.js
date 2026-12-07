// 스크립트와 학생이 말한 내용(음성 인식 결과)을 단어 단위로 맞춰 본다.
//  - ok: 맞게 말함 / missing: 빠뜨림 / unclear: 다른 단어로 들림(발음 확인) / extra: 스크립트에 없는 말
// 축약형(I'm ↔ I am), 숫자(3 ↔ three), 하이픈, 대소문자·문장부호 차이는 같은 것으로 본다.

const CONTRACT = {
  "can't": ['can', 'not'], "won't": ['will', 'not'], "shan't": ['shall', 'not'], "ain't": ['am', 'not'],
  "let's": ['let', 'us'], "y'all": ['you', 'all'], cannot: ['can', 'not'], gonna: ['going', 'to'], wanna: ['want', 'to'], gotta: ['got', 'to'],
};
const S_IS = new Set(['it', 'that', 'there', 'he', 'she', 'what', 'where', 'who', 'here', 'how', 'when', 'why', 'this', 'everything', 'everyone', 'nobody', 'somebody', 'someone', 'something', 'nothing']);
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const ORD = { first: '1st', second: '2nd', third: '3rd' };
// 같은 뜻으로 볼 단어 (축약형을 풀었을 때 애매한 것 포함)
const EQUIV = [['would', 'had'], ['is', 'has'], ['ok', 'okay'], ['alright', 'all', 'right'], ['percent', '%'], ['and', '&'], ['mom', 'mum'], ['gray', 'grey'], ['color', 'colour'], ['favorite', 'favourite'], ['center', 'centre'], ['theater', 'theatre'], ['realize', 'realise']];
const EQ = new Map();
EQUIV.forEach((g) => g.forEach((w) => EQ.set(w, g[0])));

function numberWords(n) {
  if (n < 20) return [ONES[n]];
  if (n < 100) return n % 10 ? [TENS[Math.floor(n / 10)], ONES[n % 10]] : [TENS[n / 10]];
  if (n < 1000) return [ONES[Math.floor(n / 100)], 'hundred', ...(n % 100 ? numberWords(n % 100) : [])];
  return null;
}

// 한 단어(표시용 토큰)를 비교용 단위 여러 개로 바꾼다.
function units(token) {
  let w = token.toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9'%&-]/g, '');
  w = w.replace(/^'+|'+$/g, '');
  if (!w) return [];
  if (w.includes('-')) return w.split('-').flatMap(units);
  if (CONTRACT[w]) return CONTRACT[w];
  if (/^\d+$/.test(w)) {
    const n = Number(w);
    if (n >= 1900 && n < 2100) return [w]; // 연도는 그대로 (인식기도 보통 숫자로 적는다)
    return numberWords(n) || [w];
  }
  if (/^\d+(st|nd|rd|th)$/.test(w)) return [w];
  let m;
  if ((m = w.match(/^(.+)n't$/))) return [m[1] === 'ca' ? 'can' : m[1], 'not'];
  if ((m = w.match(/^(.+)'(m|re|ve|ll|d)$/))) return [m[1], { m: 'am', re: 'are', ve: 'have', ll: 'will', d: 'would' }[m[2]]];
  if ((m = w.match(/^(.+)'s$/)) && S_IS.has(m[1])) return [m[1], 'is'];
  if (ORD[w]) return [ORD[w]];
  return [w];
}
const key = (u) => EQ.get(u) || u;

// ---------- 한국어 이름 (지명·음식·명절 등) ----------
// 영어 음성 인식은 로마자로 쓴 한국어 이름을 제대로 받아 적지 못한다 (Seoul → soul, tteokbokki → talk bogey).
// 그래서 이런 단어는 채점에서 빼고, 그 자리에서 인식된 엉뚱한 단어도 "추가로 말함"으로 치지 않는다.
const KO_WORDS = new Set(`
seoul busan pusan incheon daegu daejeon gwangju ulsan suwon sejong jeju jejudo gyeonggi gyeonggido gangwon gangwondo
chungcheong jeolla gyeongsang gangneung sokcho gyeongju jeonju yeosu tongyeong pohang andong chuncheon pyeongchang ilsan bundang pangyo
gangnam gangbuk hongdae sinchon sincheon myeongdong insadong itaewon jongno dongdaemun namdaemun yeouido jamsil seongsu euljiro mapo
hapjeong yeonnam hannam apgujeong sinsa garosu cheonggyecheon gwanghwamun gyeongbokgung changdeokgung deoksugung changgyeonggung
namsan bukhansan seoraksan hallasan jirisan gwanaksan dobongsan inwangsan bukchon hanok hangang han
kimchi gimchi bibimbap bulgogi galbi kalbi samgyeopsal tteokbokki ddeokbokki tteok gimbap kimbap japchae jjajangmyeon jajangmyeon jjamppong
naengmyeon ramyeon ramyun mandu sundubu kimchijjigae doenjang doenjangjjigae jjigae samgyetang galbitang seolleongtang gukbap haejangguk
makgeolli soju chimaek hotteok bungeoppang sundae odeng eomuk banchan gochujang
cheongdam samcheong ikseon mangwon yongsan seochon
chuseok seollal hanbok hangul hangeul taekwondo pansori noraebang norae jjimjilbang pcbang
oppa unni eonni hyung noona nuna ajumma ajeossi sunbae hoobae hubae
kakao kakaotalk naver coupang baemin toss
`.trim().split(/\s+/));
const KO_SUFFIX = /(gung|dong|san|sa|cheon|myeon|bap|guk|tang|jjigae|gogi|ri|gu|ro|gil|do|si|eup)$/;
const KO_MARK = /(eo|eu|ae|oe|ui|yeo|yeon|jj|kk|tt|pp|ss|gy|ch)/;

export function isKoreanWord(token) {
  if (/[가-힣]/.test(token)) return true;
  const w = token.toLowerCase().replace(/[’']s$/, '').replace(/[^a-z-]/g, '');
  if (!w) return false;
  if (w.split('-').some((x) => KO_WORDS.has(x))) return true;
  // 문장 중간의 대문자 로마자 이름 + 한국어 지명 꼬리(-gung, -san, -dong …)
  return /^[A-Z]/.test(token.replace(/^[^A-Za-z]+/, '')) && KO_SUFFIX.test(w) && KO_MARK.test(w) && w.length >= 5;
}

// 표시용 토큰 목록과, 토큰마다의 비교 단위
export function tokenize(text) {
  const tokens = (text || '').split(/\s+/).filter(Boolean);
  const flat = [];
  tokens.forEach((t, ti) => units(t).forEach((u) => flat.push({ u: key(u), raw: u, ti })));
  return { tokens, flat };
}

export function compare(script, heard) {
  const A = tokenize(script);
  const B = tokenize(heard);
  const koTok = A.tokens.map(isKoreanWord);
  const a = A.flat, b = B.flat;
  const n = a.length, m = b.length;
  // LCS
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i].u === b[j].u ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i].u === b[j].u) { ops.push({ op: 'ok', i, j }); i++; j++; }
    else if (j < m && (i === n || dp[i][j + 1] > dp[i + 1][j])) { ops.push({ op: 'extra', j }); j++; }
    else { ops.push({ op: 'missing', i }); i++; }
  }

  // 맞은 단어 사이의 빠짐/추가를 짝지어 "다르게 들림"으로 본다.
  const unitState = Array(n).fill('ok');
  a.forEach((x, idx) => { if (koTok[x.ti]) unitState[idx] = 'korean'; });
  const heardFor = Array(n).fill(null);
  const extras = [];
  let k = 0;
  while (k < ops.length) {
    if (ops[k].op === 'ok') { k++; continue; }
    let miss = [], ext = [];
    while (k < ops.length && ops[k].op !== 'ok') {
      if (ops[k].op === 'missing') miss.push(ops[k].i); else ext.push(ops[k].j);
      k++;
    }
    // 이어 붙이면 같은 단어 (kimchi ↔ kim chi, everyday ↔ every day)
    miss = miss.filter((mi) => {
      for (let x = 0; x < ext.length - 1; x++) {
        for (let y = x + 2; y <= Math.min(ext.length, x + 3); y++) {
          if (ext.slice(x, y).map((e) => b[e].u).join('') === a[mi].u) { ext.splice(x, y - x); return false; }
        }
      }
      return true;
    });
    // 한국어 이름 자리에서 인식된 말은 그 이름을 말하려던 것으로 본다 (이름 하나당 최대 3단어).
    const koMiss = miss.filter((mi) => unitState[mi] === 'korean');
    if (koMiss.length) {
      koMiss.forEach((mi) => { const got = ext.splice(0, 3); if (got.length) heardFor[mi] = got.map((e) => b[e].raw).join(' '); });
      miss = miss.filter((mi) => unitState[mi] !== 'korean');
    }
    const pairs = Math.min(miss.length, ext.length);
    for (let p = 0; p < miss.length; p++) {
      if (p < pairs) { unitState[miss[p]] = 'unclear'; heardFor[miss[p]] = b[ext[p]].raw; }
      else unitState[miss[p]] = 'missing';
    }
    ext.slice(pairs).forEach((x) => extras.push(b[x].raw));
  }

  // 표시용 토큰 상태 (토큰 안의 단위 중 가장 나쁜 상태)
  const rank = { ok: 0, korean: 0, unclear: 1, missing: 2 };
  const words = A.tokens.map((t, ti) => ({ text: t, state: koTok[ti] ? 'korean' : 'ok', heard: [] }));
  a.forEach((x, idx) => {
    const w = words[x.ti];
    if (rank[unitState[idx]] > rank[w.state]) w.state = unitState[idx];
    if (heardFor[idx]) w.heard.push(heardFor[idx]);
  });

  const scored = unitState.filter((s) => s !== 'korean').length;
  const okCount = unitState.filter((s) => s === 'ok').length;
  return {
    words,
    total: scored,
    ok: okCount,
    korean: words.filter((w) => w.state === 'korean').length,
    missed: unitState.filter((s) => s === 'missing').length,
    unclear: unitState.filter((s) => s === 'unclear').length,
    extra: extras.length,
    extras,
    score: scored ? Math.round((okCount / scored) * 100) : 100,
  };
}

// 연속으로 빠뜨린 부분을 구절로 묶는다.
export function missingPhrases(words) {
  const out = [];
  let cur = [];
  words.forEach((w) => {
    if (w.state === 'missing' || (w.state === 'korean' && cur.length)) cur.push(w.text);
    else if (cur.length) { out.push(cur.join(' ')); cur = []; }
  });
  if (cur.length) out.push(cur.join(' '));
  return out;
}

// 첫 글자 힌트: "Describe" → "D_______"
export function hintWord(w) {
  return w.replace(/[A-Za-z]+/g, (s, off) => (off === w.search(/[A-Za-z]/) ? s[0] + '_'.repeat(s.length - 1) : '_'.repeat(s.length)));
}

// ---------- 발음 피드백 (Part 1 / 단어 연습) ----------
// 기대한 단어(expected)가 다른 단어(heard)로 인식됐을 때, 한국인이 자주 하는 실수 패턴으로 원인을 추정한다.
const clean = (w) => String(w || '').toLowerCase().replace(/[^a-z']/g, '');
const RULES = [
  { a: 'r', b: 'l', tip: 'R/L 혼동: R은 혀를 입천장에 닿지 않게 말아서, L은 혀끝을 윗잇몸에 붙여서 발음하세요.' },
  { a: 'f', b: 'p', tip: 'F/P 혼동: F는 윗니를 아랫입술에 대고 바람을 내보내세요 (ㅍ 아님).' },
  { a: 'ph', b: 'p', tip: 'PH는 F 소리입니다. 윗니를 아랫입술에 대세요.' },
  { a: 'v', b: 'b', tip: 'V/B 혼동: V는 윗니를 아랫입술에 대고 성대를 울리세요.' },
  { a: 'th', b: 's', tip: 'TH가 S처럼 들렸어요. 혀끝을 이 사이로 살짝 내미세요.' },
  { a: 'th', b: 't', tip: 'TH가 T처럼 들렸어요. 혀끝을 윗니와 아랫니 사이에 두세요.' },
  { a: 'th', b: 'd', tip: 'TH가 D처럼 들렸어요. 혀를 이 사이에 두고 울리세요 (this, that).' },
  { a: 'th', b: 'f', tip: 'TH가 F처럼 들렸어요. 입술이 아니라 혀끝을 이 사이에.' },
  { a: 'z', b: 'j', tip: 'Z가 J(ㅈ)처럼 들렸어요. 혀를 입천장에 붙이지 말고 "즈~" 진동.' },
  { a: 'sh', b: 's', tip: 'SH가 S처럼 들렸어요. 입술을 앞으로 내밀고 "쉬".' },
  { a: 'ee', b: 'i', tip: '긴 모음(ee)이 짧게 들렸어요. "이~" 길게.' },
  { a: 'oo', b: 'u', tip: '긴 모음(oo)이 짧게 들렸어요.' },
  { a: 'w', b: 'v', tip: 'W는 입술을 동그랗게 모았다가 펴세요 (V처럼 이를 대지 않음).' },
];
function swaps(w, a, b) {
  const out = new Set();
  let i = w.indexOf(a);
  while (i !== -1) { out.add(w.slice(0, i) + b + w.slice(i + a.length)); i = w.indexOf(a, i + 1); }
  return out;
}
function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return dp[a.length][b.length];
}

export function pronTip(expected, heard) {
  const e = clean(expected), h = clean(heard).split(' ')[0] || clean(heard);
  if (!h) return '이 단어가 인식되지 않았어요. 또박또박, 조금 더 크게 읽어 보세요.';
  for (const r of RULES) {
    if (swaps(e, r.a, r.b).has(h) || swaps(h, r.a, r.b).has(e)) return r.tip;
  }
  if (e.endsWith('s') && h === e.slice(0, -1)) return '끝의 -s 소리가 빠졌어요. 복수형·3인칭 -s를 끝까지 발음하세요.';
  if (e.endsWith('ed') && (h === e.slice(0, -2) || h === e.slice(0, -1))) return '-ed(과거형) 소리가 빠졌어요. 끝의 /t/·/d/를 살려 주세요.';
  if (e.length > h.length && e.startsWith(h)) return '단어 끝소리가 약하게 들렸어요. 마지막 자음까지 분명하게.';
  if (h.length > e.length + 2 && h.startsWith(e)) return '단어 뒤에 모음을 붙여 발음했을 수 있어요 (예: "-으"). 끝을 짧게 끊으세요.';
  // 여러 규칙 조합 확인 (예: r→l + th→s)
  for (const r1 of RULES) for (const v of swaps(e, r1.a, r1.b)) for (const r2 of RULES) if (swaps(v, r2.a, r2.b).has(h)) return `${r1.tip} / ${r2.tip}`;
  const d = editDistance(e, h);
  if (d <= 2) return '비슷하지만 다른 단어로 들렸어요. 모음 소리와 강세 위치를 확인하세요.';
  return '전혀 다른 단어로 들렸어요. 모범 발음을 듣고 음절을 끊어서 천천히 연습해 보세요.';
}

// 비교 결과에서 틀린 단어 목록 (다르게 들림 + 빠뜨림)
export function mistakesOf(result) {
  const out = [];
  result.words.forEach((w) => {
    const word = w.text.replace(/^[^A-Za-z]+|[^A-Za-z']+$/g, '');
    if (!word) return;
    if (w.state === 'unclear') out.push({ word, heard: w.heard.join(' '), type: 'unclear', tip: pronTip(word, w.heard[0]) });
    else if (w.state === 'missing') out.push({ word, heard: '', type: 'missing', tip: '읽지 않았거나 인식되지 않았어요.' });
  });
  return out;
}

export const sameWord = (a, b) => clean(a).replace(/'/g, '') === clean(b).replace(/'/g, '');
