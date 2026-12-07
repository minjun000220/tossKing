// 답변 자동 채점 (문항별 0~3점). 브라우저 음성 인식 결과를 바탕으로 한 참고 점수이며,
// 강사가 기록 화면에서 점수를 고칠 수 있다.
import { compare, mistakesOf } from './compare.js';
import { estimate } from '@shared/score.js';

const STOP = new Set(('a an the and or but so to of in on at for with from by is are was were be been being am do does did have has had i you he she it we they my your his her its our their me him them this that these those there here what which who when where why how can could will would should may might must not no yes very just also some any all more most other into about as if than then too up out over under again only own same such few each both while because please tell me give details think any one').split(' '));
const words = (t) => (t || '').toLowerCase().replace(/[^a-z0-9'\s]/g, ' ').split(/\s+/).filter(Boolean);
const content = (t) => new Set(words(t).filter((w) => w.length > 2 && !STOP.has(w)).map(stem));
function stem(w) { return w.replace(/(ing|ed|es|s)$/, '').replace(/'s$/, ''); }
const overlap = (set, t) => { const h = content(t); let n = 0; for (const w of set) if (h.has(w)) n++; return n; };
const MARKERS = /\b(because|first|second|for example|for instance|so|that's why|therefore|also|in addition|reason|since|as a result|finally|overall)\b/gi;

function band(wc, [a3, a2, a1]) { return wc >= a3 ? 3 : wc >= a2 ? 2 : wc >= a1 ? 1 : 0; }

export function scoreAnswer(q, transcript, { duration } = {}) {
  const t = (transcript || '').trim();
  const wc = words(t).length;
  const speakSec = Math.max(1, Math.min(duration || q.speak, q.speak));
  const wpm = Math.round((wc / speakSec) * 60);
  const reasons = [];
  let auto = 0;
  const extra = {};

  if (!wc) {
    return { auto: 0, wc: 0, wpm: 0, reasons: ['답변이 인식되지 않았습니다. (무응답은 0점)'] };
  }

  if (q.part === 1) {
    const r = compare(q.text, t);
    const reached = r.words.length ? (r.words.map((w) => w.state).lastIndexOf('ok') + 1) / r.words.length : 0;
    const acc = r.score;
    auto = acc >= 90 ? 3 : acc >= 75 ? 2 : acc >= 45 ? 1 : 0;
    if (reached < 0.7 && auto > 1) { auto -= 1; reasons.push('지문을 끝까지 읽지 못했어요.'); }
    reasons.unshift(`발음 정확도 ${acc}% (다르게 들림 ${r.unclear}개 · 빠뜨림 ${r.missed}개)`);
    if (wpm < 100) reasons.push(`읽기 속도가 느린 편이에요 (${wpm} wpm, 목표 130~160).`);
    extra.accuracy = acc;
    extra.compare = { words: r.words.map((w) => ({ t: w.text, s: w.state, h: w.heard.join(' ') })) };
    extra.mistakes = mistakesOf(r).slice(0, 40);
  } else if (q.part === 2) {
    const kw = content(q.description || '');
    const hits = overlap(kw, t);
    auto = band(wc, [40, 24, 10]);
    if (auto === 3 && hits < 3) auto = 2;
    if (hits === 0 && auto > 1) { auto = 1; reasons.push('사진 내용과 관련된 단어가 거의 없어요.'); }
    reasons.unshift(`${wc}단어 / 사진 관련 표현 ${hits}개`);
    if (!/\b(is|are)\s+\w+ing\b/i.test(t)) reasons.push('사람의 동작은 현재진행형(is ~ing)으로 묘사해 보세요.');
    if (!/\b(left|right|middle|center|background|foreground|next to|front|behind)\b/i.test(t)) reasons.push('위치 표현(on the left, in the background…)을 넣으면 좋아요.');
    extra.hits = hits;
  } else if (q.part === 3) {
    const long = q.speak >= 30;
    auto = band(wc, long ? [38, 22, 8] : [18, 9, 4]);
    // 짧은 문항: 이유까지 붙인 완결된 답이면 최소 2점
    if (!long && auto < 2 && wc >= 8 && /\b(because|since|so)\b/i.test(t)) auto = 2;
    const rel = overlap(content(q.question), t);
    if (rel === 0 && wc >= 8 && auto > 1) { auto = 1; reasons.push('질문과 관련된 내용인지 확인하세요 (질문의 핵심어를 활용).'); }
    const mk = (t.match(MARKERS) || []).length;
    if (long && auto === 3 && mk === 0) { auto = 2; reasons.push('이유/예시 연결어(because, first, for example)를 써 보세요.'); }
    reasons.unshift(`${wc}단어 · 질문 관련어 ${rel}개${long ? ` · 연결어 ${mk}개` : ''}`);
  } else if (q.part === 4) {
    const info = content([q.info?.title, ...(q.info?.sub || []), ...(q.info?.rows || []).flat(), q.info?.foot].join(' '));
    const nums = new Set([...[...(q.info?.rows || []).flat(), ...(q.info?.sub || [])].join(' ').matchAll(/\d+/g)].map((m) => m[0]));
    const hits = overlap(info, t) + [...new Set(t.match(/\d+/g) || [])].filter((n) => nums.has(n)).length;
    const long = q.speak >= 30;
    auto = band(wc, long ? [32, 18, 6] : [13, 8, 4]);
    const need = long ? 4 : 2;
    if (auto === 3 && hits < need) auto = 2;
    if (hits === 0 && auto > 1) { auto = 1; reasons.push('표의 정보(시간·이름·장소)를 활용해 답하세요.'); }
    reasons.unshift(`${wc}단어 · 표 정보 사용 ${hits}개`);
    if (q.no === 9 || /is that (right|correct|true)|right\?$/i.test(q.question)) {
      if (!/\b(actually|not|sorry|wrong|no|correct|incorrect)\b/i.test(t)) reasons.push('Q9는 잘못된 정보를 정정하는 문제입니다 ("Actually, ~").');
    }
  } else if (q.part === 5) {
    auto = band(wc, [85, 50, 18]);
    const mk = (t.match(MARKERS) || []).length;
    const rel = overlap(content(q.question), t);
    if (auto === 3 && mk < 2) { auto = 2; reasons.push('이유 두 가지와 예시를 연결어로 구분해 보세요.'); }
    if (rel === 0 && auto > 1) { auto = 1; reasons.push('질문 주제에 대한 의견인지 확인하세요.'); }
    if (!/\b(i agree|i disagree|i prefer|i think|i believe|in my opinion)\b/i.test(t)) reasons.push('첫 문장에 입장(I agree / I prefer …)을 분명히 밝히세요.');
    reasons.unshift(`${wc}단어 · 연결어 ${mk}개 · 주제 관련어 ${rel}개`);
  }
  if (q.part !== 1 && wpm < 70 && wc > 5) reasons.push(`말하는 속도가 느린 편이에요 (${wpm} wpm).`);
  return { auto, wc, wpm, reasons, ...extra };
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
export const estimateItems = (items) => estimate(items.map((x) => ({ part: x.part, score: typeof x.teacher === 'number' ? x.teacher : x.auto })));
