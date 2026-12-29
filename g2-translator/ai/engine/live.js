// 실시간 대화: 마이크 소리를 계속 받아, 말이 끝나는 순간 글자·번역·추천을 차례로 내보낸다.
import { Vad } from './vad.js';

const RATE = 16000;
const PRE = 0.3 * RATE;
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
  constructor(engine, vadModel, emit, { lang = '' } = {}) {
    Object.assign(this, { engine, emit, lang });
    this.vads = { listen: new Vad(vadModel, { silence: 0.7, maxSpeech: 15 }), say: new Vad(vadModel, { silence: 1.3, maxSpeech: 30 }) };
    this.roles = { self: 0, other: 0 };
    this.queue = Promise.resolve();
    this.#start('listen');
  }

  // 링을 누름: 여기서부터는 내 답변(한국어)으로 듣는다. 잠시 조용하면 저절로 끝난다.
  sayStart() { this.#end(this.vads[this.mode].flush()); this.#start('say'); this.emit({ type: 'recording' }); }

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
    if (this.speaking && !was) this.emit({ type: 'speaking', mode: this.mode });
    if (!found.length) return;
    if (this.mode === 'say') this.#finishSay(found); else this.#end(found);
  }

  // 추천 답변을 고름
  choose(ko) { this.#run(async () => this.emit({ type: 'answer', ...await this.engine.choose(ko) })); }

  idle() { return this.queue; }

  #start(mode) {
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
    const { self, other } = this.roles;
    const speaker = self > other * 2 ? 'self' : other > self * 2 ? 'other' : '';
    this.roles = { self: 0, other: 0 };
    for (const f of found) {
      const audio = this.#cut(f.start, f.end);
      this.#run(() => this.#heard(audio, speaker));
    }
  }

  #finishSay(found) {
    const audio = found.length ? this.#cut(found[0].start, found.at(-1).end) : null;
    this.#start('listen');
    this.#run(async () => {
      this.emit({ type: 'thinking' });
      const r = audio ? await this.engine.say({ audio, onHeard: (ko) => this.emit({ type: 'said', ko }) }) : { ko: '' };
      this.emit(r.ko ? { type: 'answer', ...r } : { type: 'nothing' });
    });
  }

  async #heard(audio, speaker) {
    const r = await this.engine.hear({ audio, lang: this.lang, speaker, onText: (p) => this.emit({ type: 'hearing', ...p }) });
    if (!r.text) return;
    this.emit({ type: r.mine ? 'mine' : 'heard', ...r });
    if (!r.mine) this.#suggest();
  }

  // 추천은 기다리지 않는다. 그 사이 상대방이 더 말하면 이전 추천은 버려진다.
  #suggest() {
    const id = this.suggestion = (this.suggestion || 0) + 1;
    this.engine.suggest({ onReply: (x) => { if (id === this.suggestion) this.emit({ type: 'reply', id, ...x }); } })
      .then((replies) => { if (id === this.suggestion) this.emit({ type: 'replies', id, replies }); })
      .catch((e) => { if (e.message !== 'superseded') this.#fail(e); });
  }

  #run(fn) { this.queue = this.queue.then(fn).catch((e) => this.#fail(e)); }

  #fail(e) { console.error(e); this.emit({ type: 'error', error: '처리하지 못했습니다' }); }
}
