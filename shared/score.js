// 채점 결과(문항별 0~3점)로 TOEIC Speaking 예상 점수(0~200)와 등급을 계산한다.
// 서버(대시보드/강사 수정)와 클라이언트(결과 화면)가 함께 쓴다.

// 실제 시험은 Q11 비중이 크므로 Part 5 는 가중치 2.
export const PART_WEIGHT = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 2 };
// 실제 시험 문항 수
export const PART_COUNT = { 1: 2, 2: 2, 3: 3, 4: 3, 5: 1 };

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

// items: [{ part, score }] (score = 0..3, 강사 점수가 있으면 그것)
export function estimate(items) {
  const valid = (items || []).filter((x) => typeof x.score === 'number' && PART_WEIGHT[x.part]);
  if (!valid.length) return null;
  let sum = 0, w = 0;
  for (const x of valid) { sum += x.score * PART_WEIGHT[x.part]; w += PART_WEIGHT[x.part]; }
  const avg = sum / w;
  const score = toScale(avg);
  return { avg: Math.round(avg * 100) / 100, score, ...levelOf(score) };
}

// 파트별 평균(0~3) → 실제 시험 구성(문항 수·가중치)으로 환산한 예상 점수
export function estimateFromParts(partAvg) {
  let sum = 0, w = 0;
  for (const p of [1, 2, 3, 4, 5]) {
    if (typeof partAvg[p] !== 'number') continue;
    const k = PART_COUNT[p] * PART_WEIGHT[p];
    sum += partAvg[p] * k; w += k;
  }
  if (!w) return null;
  const avg = sum / w;
  const score = toScale(avg);
  return { avg: Math.round(avg * 100) / 100, score, ...levelOf(score), partial: Object.keys(partAvg).length < 5 };
}

// attempt.data.items 에 강사 점수를 반영한 최종 점수
export const finalItems = (data) => (data?.items || []).map((x) => ({ ...x, score: typeof x.teacher === 'number' ? x.teacher : x.auto }));
