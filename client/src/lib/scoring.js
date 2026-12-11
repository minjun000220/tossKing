// 답변 자동 채점 (문항별 0~3점, Part 5 는 0~5점, 소수점 한 자리). 브라우저 음성 인식 결과를 바탕으로 한 참고 점수이며,
// 강사가 기록 화면에서 점수를 고칠 수 있다.
import { compare, mistakesOf } from './compare.js';
import { estimate, maxOf, r1 } from '@shared/score.js';

const STOP = new Set(('a an the and or but so to of in on at for with from by is are was were be been being am do does did have has had i you he she it we they my your his her its our their me him them this that these those there here what which who when where why how can could will would should may might must not no yes very just also some any all more most other into about as if than then too up out over under again only own same such few each both while because please tell me give details think any one').split(' '));
const words = (t) => (t || '').toLowerCase().replace(/[^a-z0-9'\s]/g, ' ').split(/\s+/).filter(Boolean);
const content = (t) => new Set(words(t).filter((w) => w.length > 2 && !STOP.has(w)).map(stem));
function stem(w) { return w.replace(/(ing|ed|es|s)$/, '').replace(/'s$/, ''); }
const overlap = (set, t) => { const h = content(t); let n = 0; for (const w of set) if (h.has(w)) n++; return n; };
const MARKERS = /\b(because|first|second|for example|for instance|so|that's why|therefore|also|in addition|reason|since|as a result|finally|overall)\b/gi;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const OPINION = /\b(i agree|i disagree|i prefer|i'd prefer|i would prefer|i think|i believe|in my opinion|personally|i strongly)\b/i;
const REASON = /\b(because|since|so|for example|for instance|that's why)\b/i;
const PROGRESSIVE = /\b(is|are)\s+\w+ing\b/i;
const LOCATION = /\b(left|right|middle|center|centre|background|foreground|next to|in front|behind|beside|near|on the table|on the wall)\b/i;

// 답변 하나 채점. Part 1~4 는 0~3점, Part 5 는 0~5점, 소수점 한 자리.
// 길이만으로는 만점이 안 나오게 내용(질문·사진·표 관련어), 연결어, 문법 요소를 함께 본다.
export function scoreAnswer(q, transcript, { duration } = {}) {
  const t = (transcript || '').trim();
  const wc = words(t).length;
  const max = maxOf(q.part);
  const speakSec = Math.max(1, Math.min(duration || q.speak, q.speak));
  const wpm = Math.round((wc / speakSec) * 60);
  const reasons = [];
  let ratio = 0;          // 0~1, 마지막에 만점을 곱한다
  let cap = 1;            // 내용이 빠졌을 때 상한
  const extra = {};

  if (!wc) {
    return { auto: 0, max, wc: 0, wpm: 0, reasons: ['답변이 인식되지 않았습니다. (무응답은 0점)'] };
  }

  if (q.part === 1) {
    const r = compare(q.text, t);
    const reached = r.words.length ? (r.words.map((w) => w.state).lastIndexOf('ok') + 1) / r.words.length : 0;
    const acc = r.score;
    // 정확도 95% 이상이어야 만점 (80% ≈ 2.2점, 65% ≈ 1.4점)
    ratio = clamp01((acc - 40) / 55);
    if (reached < 0.9) { cap = 2 / 3; reasons.push('지문을 끝까지 읽지 못했어요.'); }
    reasons.unshift(`발음 정확도 ${acc}% (다르게 들림 ${r.unclear}개 · 빠뜨림 ${r.missed}개)`);
    if (wpm < 100) { ratio -= wpm < 80 ? 0.2 : 0.1; reasons.push(`읽기 속도가 느린 편이에요 (${wpm} wpm, 목표 130~160).`); }
    extra.accuracy = acc;
    extra.compare = { words: r.words.map((w) => ({ t: w.text, s: w.state, h: w.heard.join(' ') })) };
    extra.mistakes = mistakesOf(r).slice(0, 40);
  } else if (q.part === 2) {
    const hits = overlap(content(q.description || ''), t);
    const prog = PROGRESSIVE.test(t), loc = LOCATION.test(t);
    ratio = 0.45 * clamp01(wc / 60) + 0.35 * clamp01(hits / 6) + 0.1 * prog + 0.1 * loc;
    if (hits === 0) { cap = 1 / 3; reasons.push('사진 내용과 관련된 단어가 거의 없어요.'); }
    reasons.unshift(`${wc}단어 / 사진 관련 표현 ${hits}개`);
    if (wc < 45) reasons.push('30초 동안 45단어 이상, 4~5문장으로 묘사해 보세요.');
    if (!prog) reasons.push('사람의 동작은 현재진행형(is ~ing)으로 묘사해 보세요.');
    if (!loc) reasons.push('위치 표현(on the left, in the background…)을 넣으면 좋아요.');
    extra.hits = hits;
  } else if (q.part === 3) {
    const long = q.speak >= 30;
    const rel = overlap(content(q.question), t);
    const mk = (t.match(MARKERS) || []).length;
    if (long) ratio = 0.45 * clamp01(wc / 60) + 0.3 * clamp01(rel / 3) + 0.25 * clamp01(mk / 3);
    else ratio = 0.5 * clamp01(wc / 30) + 0.3 * clamp01(rel / 2) + 0.2 * REASON.test(t);
    if (rel === 0) { cap = 0.4; reasons.push('질문과 관련된 내용인지 확인하세요 (질문의 핵심어를 활용).'); }
    if (long && mk < 2) reasons.push('이유/예시 연결어(because, first, for example)를 2개 이상 써 보세요.');
    if (!long && !REASON.test(t)) reasons.push('짧은 답이라도 이유(because ~)를 한 문장 붙이세요.');
    reasons.unshift(`${wc}단어 · 질문 관련어 ${rel}개${long ? ` · 연결어 ${mk}개` : ''}`);
  } else if (q.part === 4) {
    const info = content([q.info?.title, ...(q.info?.sub || []), ...(q.info?.rows || []).flat(), q.info?.foot].join(' '));
    const nums = new Set([...[...(q.info?.rows || []).flat(), ...(q.info?.sub || [])].join(' ').matchAll(/\d+/g)].map((m) => m[0]));
    const hits = overlap(info, t) + [...new Set(t.match(/\d+/g) || [])].filter((n) => nums.has(n)).length;
    const long = q.speak >= 30;
    ratio = long ? 0.4 * clamp01(wc / 55) + 0.6 * clamp01(hits / 8) : 0.4 * clamp01(wc / 22) + 0.6 * clamp01(hits / 4);
    if (hits === 0) { cap = 1 / 3; reasons.push('표의 정보(시간·이름·장소)를 활용해 답하세요.'); }
    reasons.unshift(`${wc}단어 · 표 정보 사용 ${hits}개`);
    if (long && hits < 6) reasons.push('Q10은 해당하는 항목을 빠짐없이(시간·장소·이름) 모두 말해야 해요.');
    if (q.no === 9 || /is that (right|correct|true)|right\?$/i.test(q.question)) {
      if (!/\b(actually|not|sorry|wrong|no|correct|incorrect)\b/i.test(t)) { cap = Math.min(cap, 2 / 3); reasons.push('Q9는 잘못된 정보를 정정하는 문제입니다 ("Actually, ~").'); }
    }
  } else if (q.part === 5) {
    const mk = (t.match(MARKERS) || []).length;
    const rel = overlap(content(q.question), t);
    const op = OPINION.test(t);
    ratio = 0.45 * clamp01(wc / 130) + 0.25 * clamp01(mk / 4) + 0.15 * clamp01(rel / 3) + 0.15 * op;
    if (rel === 0) { cap = 0.4; reasons.push('질문 주제에 대한 의견인지 확인하세요.'); }
    if (wc < 100) reasons.push('60초 동안 100단어 이상 말해 보세요 (입장 → 이유 2개 → 예시 → 결론).');
    if (mk < 3) reasons.push('이유 두 가지와 예시를 연결어(First, Second, For example)로 구분해 보세요.');
    if (!op) reasons.push('첫 문장에 입장(I agree / I prefer …)을 분명히 밝히세요.');
    reasons.unshift(`${wc}단어 · 연결어 ${mk}개 · 주제 관련어 ${rel}개`);
  }
  if (q.part !== 1 && wpm < 80 && wc > 5) { ratio -= 0.1; reasons.push(`말하는 속도가 느린 편이에요 (${wpm} wpm).`); }
  const auto = r1(Math.max(0, Math.min(cap, ratio)) * max);
  return { auto, max, wc, wpm, reasons, ...extra };
}

// 한 세션(연습/모의고사)의 결과 → 저장용 items + 예상 점수
export function buildItems(questions, answers) {
  return questions.map((q, i) => {
    const a = answers[i] || {};
    const s = scoreAnswer(q, a.transcript, { duration: a.duration });
    const prompt = q.question || (q.part === 2 ? 'Describe the picture in as much detail as you can.' : q.title || '');
    return { no: q.no, part: q.part, prompt, transcript: a.transcript || '', duration: Math.round(a.duration || 0), ...s };
  });
}
export const estimateItems = (items) => estimate(items.map((x) => ({ part: x.part, max: x.max, score: typeof x.teacher === 'number' ? x.teacher : x.auto })));
