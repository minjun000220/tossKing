// 내 말투와 대화 방식 분석: 존댓말/반말, 문장 길이, 자주 쓰는 첫마디·끝맺음, 되묻는 습관
const ENDINGS = ['거든요', '잖아요', '더라고요', '같아요', '같습니다', '할게요', '볼게요', '네요', '군요', '는데요', '을까요', '습니다', '거든', '잖아', '더라', '같아', '는데', '할게', '을까', '지 뭐', 'ㅋㅋ', 'ㅎㅎ'];
const strip = (s) => s.trim().replace(/[.!?~…^\sㅋㅎㅠㅜ]+$/u, '');

export function speechLevel(ko) {
  const s = strip(ko);
  if (/(니다|니까|십시오|시죠)$/.test(s)) return 'formal';
  if (/(요|죠)$/.test(s)) return 'polite';
  return 'casual';
}

const top = (counts, min, n) => [...counts].filter(([, c]) => c >= min).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);

// texts: 내가 한 말 (최근 것부터)
export function analyze(texts) {
  if (texts.length < 3) return null;
  const n = { formal: 0, polite: 0, casual: 0 };
  const first = new Map(); const last = new Map();
  let length = 0; let asks = 0; let bright = 0;
  for (const t of texts) {
    n[speechLevel(t)] += 1;
    length += t.length;
    if (/\?|(까요|나요|가요|을까|니까)\s*$/.test(t)) asks += 1;
    if (/[!~]|ㅋㅋ|ㅎㅎ/.test(t)) bright += 1;
    const w = t.trim().split(/[\s,.!?~]+/)[0];
    if (w && w.length <= 3) first.set(w, (first.get(w) || 0) + 1);
    for (const e of ENDINGS) if (strip(t).endsWith(e) || (/[ㅋㅎ]/.test(e) && t.includes(e))) last.set(e, (last.get(e) || 0) + 1);
  }
  const [level, count] = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  const many = Math.max(2, Math.ceil(texts.length * 0.08));
  return {
    level, levelRatio: count / texts.length, length: Math.round(length / texts.length),
    openers: top(first, many, 4), endings: top(last, many, 4),
    asksBack: asks / texts.length, bright: bright / texts.length, samples: texts.length,
  };
}

const LEVEL = {
  formal: '하십시오체 (every line ends in -습니다/-습니까/-십시오, not -요)',
  polite: '해요체 (every line ends in -요)',
  casual: '반말 (casual: never end a line in -요 or -습니다. e.g. "좋아, 갈게", "난 좀 힘들 것 같아", "언제 볼까?")',
};

// 언어 모델에게 주는 말투 설명
export function describe(s) {
  const out = [`Speech level: ${LEVEL[s.level]}`, `Usual length: about ${s.length} characters${s.length <= 12 ? ' (keep it very short)' : s.length >= 28 ? ' (talks in fuller sentences)' : ''}`];
  if (s.openers.length) out.push(`Often starts with: ${s.openers.join(', ')}`);
  if (s.endings.length) out.push(`Often ends with: ${s.endings.join(', ')}`);
  if (s.asksBack >= 0.3) out.push('Often asks back to keep the talk going');
  if (s.bright >= 0.4) out.push('Bright, lively tone with "!"');
  else if (s.bright <= 0.1) out.push('Calm tone, rarely uses "!"');
  return out.map((x) => `- ${x}`).join('\n');
}
