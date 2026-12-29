// 내 말을 배우는 기억. 어떤 상황에서 무슨 말을 했는지 쌓아 두고, 비슷한 상황이 오면 꺼내 쓴다.
// 파일 하나(JSON)에 저장하며 이 컴퓨터 밖으로 나가지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const MAX = 3000;
const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function grams(s) {
  const m = new Map();
  for (const w of norm(s).split(' ')) {
    const t = `^${w}`;
    for (let i = 0; i < t.length - 1; i++) { const g = t.slice(i, i + 2); m.set(g, (m.get(g) || 0) + 1); }
  }
  return m;
}

// "좋아요! 못 드시는 거 있으세요?" 처럼 인사말이 섞여도 핵심 문장끼리 비교하도록 나눈다
function sentences(s) {
  const all = String(s || '').split(/[.!?。？！\n]+/).map(norm).filter(Boolean);
  const main = all.filter((x) => x.replace(/ /g, '').length >= 7);
  return main.length ? main : all;
}

function speechLevel(ko) {
  const s = ko.trim().replace(/[.!?~…\s]+$/u, '');
  if (/(니다|니까|십시오)$/.test(s)) return 'formal';
  if (/(요|죠)$/.test(s)) return 'polite';
  return 'casual';
}

export class Memory {
  constructor(file) {
    this.file = file;
    this.items = [];
    if (file && fs.existsSync(file)) this.items = JSON.parse(fs.readFileSync(file, 'utf8')).items;
    this.vectors = new Map();
  }

  // kind: spoken = 직접 말한 답, chosen = 추천에서 고른 답
  learn({ heard = '', ko, en = '', kind }) {
    const text = String(ko || '').trim();
    if (!text) return null;
    const same = this.items.find((x) => norm(x.ko) === norm(text) && norm(x.heard) === norm(heard));
    if (same) { same.count += 1; same.at = Date.now(); if (en) same.en = en; if (kind === 'spoken') same.kind = kind; this.#save(); return same; }
    const item = { id: randomUUID(), heard, ko: text, en, kind, count: 1, at: Date.now() };
    this.items.push(item);
    if (this.items.length > MAX) this.items.sort((a, b) => a.at - b.at).splice(0, this.items.length - MAX);
    this.#save();
    return item;
  }

  setEnglish(id, en) {
    const x = this.items.find((i) => i.id === id);
    if (x) { x.en = en; this.#save(); }
  }

  remove(id) {
    const n = this.items.length;
    this.items = this.items.filter((x) => x.id !== id);
    this.#save();
    return this.items.length < n;
  }

  clear() { this.items = []; this.#save(); }

  // 상대방 말과 비슷한 상황에서 내가 했던 말. score 는 0~1.
  recall(heard, limit = 5) {
    const qs = sentences(heard).map(grams);
    if (!qs.length || !this.items.length) return [];
    const df = new Map();
    const vecs = this.items.map((x) => this.#vectors(x));
    for (const vs of vecs) for (const g of new Set(vs.flatMap((v) => [...v.keys()]))) df.set(g, (df.get(g) || 0) + 1);
    const idf = (g) => Math.log(1 + (this.items.length + 1) / ((df.get(g) || 0) + 0.5));
    const len = (v) => Math.sqrt([...v].reduce((s, [g, n]) => s + (n * idf(g)) ** 2, 0)) || 1;
    const cosine = (a, b) => {
      let dot = 0;
      for (const [g, n] of a) { const m = b.get(g); if (m) dot += n * m * idf(g) ** 2; }
      return dot / (len(a) * len(b));
    };
    return this.items.map((item, i) => {
      let score = 0;
      for (const q of qs) for (const v of vecs[i]) score = Math.max(score, cosine(q, v));
      return { item, score };
    }).filter((r) => r.score > 0.12)
      .sort((a, b) => b.score * weight(b.item) - a.score * weight(a.item))
      .slice(0, limit);
  }

  // 평소 말투 요약. 직접 말한 문장만 근거로 삼는다 (추천에서 고른 문장은 AI 말투라서 제외).
  style() {
    const mine = this.items.filter((x) => x.kind === 'spoken').sort((a, b) => b.at - a.at).slice(0, 200);
    if (mine.length < 3) return null;
    const n = { formal: 0, polite: 0, casual: 0 };
    for (const x of mine) n[speechLevel(x.ko)] += 1;
    const level = Object.entries(n).sort((a, b) => b[1] - a[1])[0][0];
    return { level, length: Math.round(mine.reduce((s, x) => s + x.ko.length, 0) / mine.length), recent: mine.slice(0, 6).map((x) => x.ko) };
  }

  #vectors(x) {
    let v = this.vectors.get(x.id);
    if (!v) { v = sentences(x.heard).map(grams); this.vectors.set(x.id, v); }
    return v;
  }

  #save() {
    if (!this.file) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(`${this.file}.tmp`, JSON.stringify({ items: this.items }));
    fs.renameSync(`${this.file}.tmp`, this.file);
  }
}

const weight = (x) => (x.kind === 'spoken' ? 1.15 : 1) * (1 + Math.min(5, x.count - 1) * 0.05);
export const sameText = (a, b) => norm(a) === norm(b);
