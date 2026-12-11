// 채점 결과(문항별 0~3점, Part 5 는 0~5점)로 TOEIC Speaking 예상 점수(0~200)와 등급을 계산한다.
// 서버(대시보드/강사 수정)와 클라이언트(결과 화면)가 함께 쓴다.

// 실제 시험은 Q11 비중이 크므로 Part 5 는 가중치 2.
export const PART_WEIGHT = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 2 };
// 실제 시험 문항 수
export const PART_COUNT = { 1: 2, 2: 2, 3: 3, 4: 3, 5: 1 };

// 문항 만점: 실제 시험처럼 Part 5(Q11)는 5점, 나머지는 3점
export const PART_MAX = { 1: 3, 2: 3, 3: 3, 4: 3, 5: 5 };
export const maxOf = (part) => PART_MAX[part] || 3;
// 예전 기록의 Part 5 는 3점 만점이었으므로 max 가 없으면 3점으로 본다
export const itemMax = (x) => (x?.part === 5 && x?.max === 5 ? 5 : 3);
export const r1 = (v) => Math.round((Number(v) || 0) * 10) / 10;
export const fmt1 = (v) => (typeof v === 'number' && !Number.isNaN(v) ? r1(v).toFixed(1) : '—');
// 0~3 기준으로 맞춘 점수
const norm3 = (x) => (x.score / itemMax(x)) * 3;
// 지금 만점 기준으로 바꾼 점수 (예전 3점 만점 Part 5 → 5점 만점)
export const scoreOnPartMax = (x) => r1((x.score / itemMax(x)) * maxOf(x.part));

export const LEVELS = [
  { min: 200, grade: 'AH', label: 'Advanced High' },
  { min: 180, grade: 'AM', label: 'Advanced Mid' },
  { min: 160, grade: 'AL', label: 'Advanced Low' },
  { min: 140, grade: 'IH', label: 'Intermediate High' },
  { min: 130, grade: 'IM3', label: 'Intermediate Mid 3' },
  { min: 120, grade: 'IM2', label: 'Intermediate Mid 2' },
  { min: 110, grade: 'IM1', label: 'Intermediate Mid 1' },
  { min: 90, grade: 'IL', label: 'Intermediate Low' },
  { min: 60, grade: 'NH', label: 'Novice High' },
  { min: 30, grade: 'NM', label: 'Novice Mid' },
  { min: 0, grade: 'NL', label: 'Novice Low' },
];

export const levelOf = (score) => LEVELS.find((l) => score >= l.min) || LEVELS[LEVELS.length - 1];

// 평균 점수(0~3) → 0~200, 10점 단위
export const toScale = (avg3) => Math.max(0, Math.min(200, Math.round(((avg3 / 3) * 200) / 10) * 10));

// items: [{ part, score, max }] (강사 점수가 있으면 그것)
export function estimate(items) {
  const valid = (items || []).filter((x) => typeof x.score === 'number' && PART_WEIGHT[x.part]);
  if (!valid.length) return null;
  let sum = 0, w = 0;
  for (const x of valid) { sum += norm3(x) * PART_WEIGHT[x.part]; w += PART_WEIGHT[x.part]; }
  const avg = sum / w;
  const score = toScale(avg);
  return { avg: Math.round(avg * 100) / 100, score, ...levelOf(score) };
}

// 파트별 평균(파트 만점 기준) → 실제 시험 구성(문항 수·가중치)으로 환산한 예상 점수
export function estimateFromParts(partAvg) {
  let sum = 0, w = 0;
  for (const p of [1, 2, 3, 4, 5]) {
    if (typeof partAvg[p] !== 'number') continue;
    const k = PART_COUNT[p] * PART_WEIGHT[p];
    sum += (partAvg[p] / maxOf(p)) * 3 * k; w += k;
  }
  if (!w) return null;
  const avg = sum / w;
  const score = toScale(avg);
  return { avg: Math.round(avg * 100) / 100, score, ...levelOf(score), partial: Object.keys(partAvg).length < 5 };
}

// attempt.data.items 에 강사 점수를 반영한 최종 점수
export const finalItems = (data) => (data?.items || []).map((x) => ({ ...x, score: typeof x.teacher === 'number' ? x.teacher : x.auto }));

// 기록 하나의 대표 점수: 한 파트 연습이면 그 파트 만점 기준 평균, 모의고사면 3점 기준 평균
export function attemptScore(items) {
  if (!items.length) return null;
  const parts = new Set(items.map((x) => x.part));
  if (parts.size === 1) return r1(items.reduce((s, x) => s + scoreOnPartMax(x), 0) / items.length);
  return r1(items.reduce((s, x) => s + norm3(x), 0) / items.length);
}
export const attemptMax = (a) => (a?.kind === 'practice' && a?.part === 5 ? 5 : 3);
