// All study content lives on the server and is only sent to logged-in users
// after the teacher has released it.
import * as p1 from './part1.js';
import * as p2 from './part2.js';
import * as p3 from './part3.js';
import * as p4 from './part4.js';
import * as p5 from './part5.js';
import { units } from './words.js';
import { strategies, PARTS } from './strategies.js';

export { units, strategies, PARTS };

export const DIFFS = { easy: '기초', medium: '중급', hard: '고급' };
export const practice = { 1: p1.practice, 2: p2.practice, 3: p3.practice, 4: p4.practice, 5: p5.practice };

export const mockDifficulty = (n) => (n <= 10 ? 'easy' : n <= 20 ? 'medium' : 'hard');

// Mock n (1..30) → 11 questions
export function buildMock(n) {
  const d = mockDifficulty(n);
  const i = (n - 1) % 10;
  const P1 = p1.mockPool[d], P2 = p2.mockPool[d];
  const s3 = p3.mockPool[d][i], s4 = p4.mockPool[d][i], s5 = p5.mockPool[d][i];
  const qs = [];
  [P1[2 * i], P1[2 * i + 1]].forEach((x, k) => qs.push({ no: 1 + k, part: 1, prep: 45, speak: 45, text: x.text, title: x.title }));
  [P2[2 * i], P2[2 * i + 1]].forEach((x, k) => qs.push({ no: 3 + k, part: 2, prep: 45, speak: 30, ...x, key: `mock:${n}:q${3 + k}` }));
  s3.questions.forEach((q, k) => qs.push({ no: 5 + k, part: 3, prep: 3, speak: k === 2 ? 30 : 15, intro: s3.intro, question: q, sample: s3.samples?.[k] }));
  s4.questions.forEach((q, k) => qs.push({ no: 8 + k, part: 4, prep: 3, speak: k === 2 ? 30 : 15, info: { title: s4.title, sub: s4.sub, head: s4.head, rows: s4.rows, foot: s4.foot }, caller: s4.caller, question: q }));
  qs.push({ no: 11, part: 5, prep: 45, speak: 60, question: s5.question });
  return { key: `mock:${n}`, n, title: `모의고사 ${n}회`, difficulty: d, questions: qs };
}

// Catalog of every releasable item (metadata only)
export function catalog() {
  const items = [];
  for (let n = 1; n <= 30; n++) items.push({ key: `mock:${n}`, type: 'mock', n, title: `모의고사 ${n}회`, difficulty: mockDifficulty(n) });
  for (const part of [1, 2, 3, 4, 5]) {
    practice[part].forEach((x, i) => items.push({ key: `p${part}:${x.id}`, type: 'practice', part, idx: i + 1, title: x.title, difficulty: x.difficulty }));
  }
  units.forEach((u) => items.push({ key: `words:${u.id}`, type: 'words', title: u.title, desc: u.desc, count: u.words.length }));
  return items;
}
export const ALL_KEYS = new Set(catalog().map((x) => x.key));

export function getItem(key) {
  let m;
  if ((m = key.match(/^mock:(\d+)$/))) { const n = Number(m[1]); return n >= 1 && n <= 30 ? buildMock(n) : null; }
  if ((m = key.match(/^p([1-5]):(.+)$/))) {
    const it = practice[m[1]].find((x) => x.id === m[2]);
    return it ? { key, part: Number(m[1]), ...it } : null;
  }
  if ((m = key.match(/^words:(.+)$/))) { const u = units.find((x) => x.id === m[1]); return u ? { key, ...u } : null; }
  return null;
}
