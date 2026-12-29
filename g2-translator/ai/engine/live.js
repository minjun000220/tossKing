// 실시간 대화: 마이크 소리를 계속 받아, 말이 끝나는 순간 글자·번역·추천을 차례로 내보낸다.
import { Vad } from './vad.js';

const RATE = 16000;
const PRE = 0.3 * RATE;
const INTERIM = 1.5 * RATE; // 말하는 중에 이만큼 새로 쌓일 때마다 중간 번역
const KEEP = 40 * RATE; // 지난 소리 보관 (가장 긴 말 + 여유)

// 작게 들어오는 마이크도 목소리 감지가 되도록 서서히 크기를 맞춘다. 원본은 그대로 보관한다.
class Gain {
  peak = 0.02;

  apply(x) {
    let s = 0;
    for (const v of x) s += v * v;
    const level = Math.sqrt(s / (x.length || 1));
    this.peak = Math.max(level, this.peak * 0.995, 0.002);
    const g = Math.min(40, Math.max(1, 0.08 / this.peak));
    return x.map((v) => Math.max(-1, Math.min(1, v * g)));
  }
}

export class Live {
  // emit(event) 로 결과를 내보낸다
  constructor(engine, vadModel, emit, { lang = '', reply = '' } = {}) {
    if (reply) engine.setReply(reply);
    Object.assign(this, { engine, emit, lang });
    this.vads = { listen: new Vad(vadModel, { silence: 0.6, maxSpeech: 12 }), say: new Vad(vadModel, { silence: 1.3, maxSpeech: 30 }) };
    this.roles = { self: 0, other: 0 };
    this.queue = Promise.resolve();
    this.#start('listen');
  }

  // 링을 누름: 여기서부터는 내 답변(한국어)으로 듣는다. 잠시 조용하면 저절로 끝난다.
  sayStart() { this.#end(this.vads[this.mode].flush()); this.#start('say'); this.emit({ type: 'recording' }); }

  // 내 목소리 등록: 화면에 뜬 문장을 읽는 소리로 배운다
  enrollStart() { this.#end(this.vads[this.mode].flush()); this.#start('say'); this.enrolling = true; this.emit({ type: 'recording', enroll: true }); }

  // 링을 다시 누름: 지금까지 말한 것으로 끝낸다
  sayStop() {
    if (this.mode !== 'say') return;
    const found = this.vads.say.flush();
    this.#finishSay(found);
  }

  sayCancel() { if (this.mode === 'say') { this.#start('listen'); this.emit({ type: 'cancelled' }); } }

  // 안경이 알려 주는 말하는 사람: self(나) / other(상대방) / unknown
  push(samples, role) {
    this.#store(samples);
    if (role === 'self' || role === 'other') this.roles[role] += samples.length;
    const was = this.speaking;
    const vad = this.vads[this.mode];
    const found = vad.push(this.gain.apply(samples));
    this.speaking = vad.speaking;
    if (this.speaking && !was) {
      this.emit({ type: 'speaking', mode: this.mode });
      this.since = this.offset + this.buffer.length - samples.length - PRE; // 이번 말이 시작된 곳
      this.shown = this.since;
      this.ready = null;
    }
    const level = Math.sqrt(samples.reduce((a, v) => a + v * v, 0) / (samples.length || 1));
    this.loud = Math.max(level, this.loud * 0.98);
    if (level < this.loud * 0.12) this.quiet += samples.length;
    else { this.quiet = 0; }
    if (this.speaking && this.mode === 'listen' && !found.length) this.#interim(role);
    if (!found.length) return;
    if (this.mode === 'say') this.#finishSay(found); else this.#end(found);
  }

  // 마이크 없이 글자로 시험할 때
  text(text) { this.#run(() => this.#heard({ speaker: 'other', text })); }

  // 추천 답변을 고름
  choose(ko) { this.#run(async () => this.emit({ type: 'answer', ...await this.engine.choose(ko) })); }

  idle() { return this.queue; }

  #start(mode) {
    this.partial?.ctrl.abort(new Error('superseded'));
    this.partial = this.ready = null;
    this.enrolling = false;
    this.quiet = 0;
    this.loud = 0;
    this.mode = mode;
    this.vads[mode].reset();
    this.gain ??= new Gain();
    this.buffer = new Float32Array(0);
    this.offset = 0;
    this.speaking = false;
    this.roles = { self: 0, other: 0 };
  }

  #store(x) {
    const cut = Math.max(0, this.buffer.length + x.length - KEEP);
    const next = new Float32Array(this.buffer.length - cut + x.length);
    next.set(this.buffer.subarray(cut)); next.set(x, this.buffer.length - cut);
    this.buffer = next;
    this.offset += cut;
  }

  #cut(from, to) {
    const a = Math.max(0, from - PRE - this.offset); const b = Math.min(this.buffer.length, to + PRE - this.offset);
    return { samples: this.buffer.slice(a, Math.max(a, b)), sampleRate: RATE };
  }

  #end(found) {
    if (!found.length) return;
    const early = this.partial ?? this.ready;
    this.partial?.ctrl.abort(new Error('superseded'));
    this.partial = this.ready = null;
    this.shown = this.since = this.offset + this.buffer.length;
    const { self, other } = this.roles;
    const speaker = self > other * 2 ? 'self' : other > self * 2 ? 'other' : '';
    this.roles = { self: 0, other: 0 };
    for (const f of found) {
      const audio = this.#cut(f.start, f.end);
      const heard = found.length === 1 && early && early.until >= f.end - 0.05 * RATE ? early.heard : null;
      this.#run(async () => this.#heard({ audio, speaker, heard: await heard }));
    }
  }

  #finishSay(found) {
    const audio = found.length ? this.#cut(found[0].start, found.at(-1).end) : null;
    const enrolling = this.enrolling;
    this.#start('listen');
    this.#run(async () => {
      if (enrolling) { this.emit({ type: 'enrolled', ok: !!audio && await this.engine.enroll(audio) }); return; }
      this.emit({ type: 'thinking' });
      const r = audio ? await this.engine.say({ audio, onHeard: (ko) => this.emit({ type: 'said', ko }) }) : { ko: '' };
      this.emit(r.ko ? { type: 'answer', ...r } : { type: 'nothing' });
    });
  }

  async #heard({ audio, speaker, text, heard }) {
    const r = await this.engine.hear({ audio, heard, text, lang: this.lang, speaker, onText: (p) => this.emit({ type: 'hearing', ...p }) });
    if (!r.text) { this.emit({ type: 'quiet' }); if (this.owed && !this.speaking) this.#suggest(); return; }
    this.emit({ type: r.mine ? 'mine' : 'heard', ...r });
    // 긴 말이 중간에 나뉘었거나 이어서 말하는 중이면, 다 끝난 뒤에 추천한다
    this.owed = !r.mine;
    if (!r.mine && !this.speaking) this.#suggest();
  }

  // 추천은 기다리지 않는다. 그 사이 상대방이 더 말하면 이전 추천은 버려진다.
  #suggest() {
    this.owed = false;
    const id = this.suggestion = (this.suggestion || 0) + 1;
    this.engine.suggest({ onPron: (x) => { if (id === this.suggestion) this.emit({ type: 'pron', id, ...x }); }, onReply: (x) => { if (id === this.suggestion) this.emit({ type: 'reply', id, ...x }); } })
      .then((replies) => { if (id === this.suggestion) this.emit({ type: 'replies', id, replies }); })
      .catch((e) => { if (e.message !== 'superseded') this.#fail(e); });
  }

  // 앞의 일이 밀려 있거나 이미 중간 번역 중이면 건너뛴다. 최종 번역이 늦어지면 안 되기 때문이다.
  // 말이 잠깐 멈추면 곧 끝날 것으로 보고 미리 인식한다. 정말 끝나면 그 결과를 그대로 최종으로 쓴다.
  #interim(role) {
    const now = this.offset + this.buffer.length;
    const paused = this.quiet >= 0.2 * RATE && now - this.shown > this.quiet;
    if (this.busy || this.partial || role === 'self' || !(paused || now - this.shown >= INTERIM)) return;
    this.shown = now;
    const ctrl = new AbortController();
    const heard = this.engine.listen(this.#cut(this.since + PRE, now), this.lang);
    const p = this.partial = { ctrl, heard, until: now };
    heard.then((h) => this.engine.interim({ heard: h, signal: ctrl.signal, onText: (x) => { if (!ctrl.signal.aborted) this.emit({ type: 'hearing', ...x }); } }))
      .catch((e) => { if (!ctrl.signal.aborted) console.error('중간 번역 실패:', e.message); })
      .finally(() => { p.done = true; if (this.partial === p) { this.partial = null; this.ready = p; } });
  }

  #run(fn) {
    this.busy = (this.busy || 0) + 1;
    this.queue = this.queue.then(fn).catch((e) => this.#fail(e)).finally(() => { this.busy -= 1; });
  }

  #fail(e) { console.error(e); this.emit({ type: 'error', error: '처리하지 못했습니다' }); }
}
