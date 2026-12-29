// 목소리로 나와 상대방을 구분한다. 목소리의 특징(숫자 192개)만 이 컴퓨터에 저장하고, 녹음은 남기지 않는다.
import fs from 'node:fs';
import path from 'node:path';

const SELF = 0.42; // 이만큼 비슷하면 나. 시험한 목소리에서 같은 사람 0.5~0.8, 다른 사람 0.3 이하
const OTHER = 0.32; // 이보다 다르면 상대방. 그 사이는 판단하지 않는다
const FULL = 20; // 이만큼 모이면 새 목소리를 조금씩만 섞는다

const unit = (v) => { const n = Math.hypot(...v) || 1; return Array.from(v, (x) => x / n); };
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

export class Voice {
  constructor(file) {
    this.file = file;
    this.profile = null; this.count = 0;
    if (file && fs.existsSync(file)) Object.assign(this, JSON.parse(fs.readFileSync(file, 'utf8')));
  }

  get ready() { return !!this.profile; }

  // 'self'(나) | 'other'(상대방) | ''(모름: 등록 전이거나, 너무 짧거나, 애매함)
  who(voice) {
    if (!this.profile || !voice) return '';
    const s = dot(unit(voice), this.profile);
    return s >= SELF ? 'self' : s <= OTHER ? 'other' : '';
  }

  enroll(voice) { this.profile = unit(voice); this.count = 5; this.#save(); }

  // 내가 말한 것이 확실할 때(링을 누르고 말함) 조금씩 더 정확해진다. 처음이면 이걸로 등록한다.
  add(voice) {
    if (!voice) return;
    const v = unit(voice);
    if (!this.profile) { this.profile = v; this.count = 1; } else {
      if (dot(v, this.profile) < SELF) return; // 안경을 다른 사람이 써 봤을 수 있다
      this.profile = unit(this.profile.map((x, i) => x * this.count + v[i]));
      this.count = Math.min(FULL, this.count + 1);
    }
    this.#save();
  }

  clear() { this.profile = null; this.count = 0; if (this.file) fs.rmSync(this.file, { force: true }); }

  #save() {
    if (!this.file) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify({ profile: this.profile, count: this.count }), { mode: 0o600 });
  }
}
