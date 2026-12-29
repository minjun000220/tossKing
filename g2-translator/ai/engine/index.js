// 자체 AI 엔진: 듣기 → 번역 → 추천 답변 4개 → 고르기/직접 말하기 → 배우기
import { LANGS } from './languages.js';
import { PRIORITY } from './llm.js';
import { sameText } from './memory.js';
import { pronounce } from './pronounce.js';

const IDLE_RESET = 10 * 60 * 1000;
const RECALL_AS_IS = 0.5; // 이만큼 비슷한 상황이면 예전 내 답을 그대로 추천에 넣는다
const LEVEL = {
  formal: 'formal 하십시오체 (-습니다/-습니까)', polite: 'polite 해요체 (-요)', casual: 'casual 반말',
};

const T_KO = 'You interpret live conversation for a Korean user. Translate what the other person said into natural spoken Korean (해요체). Keep every detail: times, numbers, names, negation, and who does what. If it is a question, keep it a question. Do not add or answer anything. Return JSON {"ko": translation}.';
const T_EN = 'You are the English voice of a Korean user talking with someone. Turn the user\'s Korean sentence into what a friendly native speaker would actually say in conversation: short, simple words, contractions. Keep the meaning, numbers and names exactly. Use the conversation only to resolve what is omitted in Korean. Return JSON {"en": sentence}.';
const SUGGEST = 'You write what a Korean user could say next in a live conversation. "Them" is the other person, "Me" is the user. Return JSON {"replies": [4 Korean sentences]}.\nRules:\n- Each is something Me says directly in answer to the last thing Them said.\n- The four must differ in intent, for example: accept, decline politely, ask something back, suggest an alternative.\n- One short spoken sentence each, at most 25 characters.\n- Do not invent facts about the user (allergies, job, plans, experience). If a fact is needed and unknown, write replies that work either way or ask back.\n- What Me said under "How I answered before" is true about the user. Use it when it fits, and never write a reply that contradicts it.\n- Follow the user\'s speaking style if given, otherwise 해요체.';

const one = (k, max) => ({ type: 'object', properties: { [k]: { type: 'string', maxLength: max } }, required: [k] });
const FOUR = { type: 'object', properties: { replies: { type: 'array', minItems: 4, maxItems: 4, items: { type: 'string', maxLength: 50 } } }, required: ['replies'] };

export class Engine {
  constructor({ stt, llm, memory, now = Date.now }) {
    Object.assign(this, { stt, llm, memory, now });
    this.reset();
  }

  reset() {
    this.turns = [];
    this.english = new Map(); // 추천 답변의 영어를 미리 만들어 둔 것
    this.prepare?.abort();
    this.suggesting?.abort(new Error('superseded'));
    this.last = this.now();
  }

  // 상대방 말(또는 내가 그냥 한 한국어)을 듣는다. mine=true 면 내가 한 말이라 번역하지 않는다.
  async hear({ audio, text, lang = '' }) {
    if (this.now() - this.last > IDLE_RESET) this.reset();
    this.last = this.now();
    const h = audio ? await this.stt.transcribe(audio, lang) : { text: String(text || '').trim(), lang };
    if (!h.text) return { text: '', lang: h.lang, ko: '', mine: false };
    if (h.lang === 'ko' || (!h.lang && /[가-힣]/.test(h.text))) {
      this.memory.learn({ heard: this.#lastHeard(), ko: h.text, kind: 'spoken' });
      this.#push('me', h.text);
      return { text: h.text, lang: 'ko', langName: LANGS.ko.ko, ko: h.text, mine: true };
    }
    const { ko } = await this.llm.json('translate', {
      system: T_KO, priority: PRIORITY.translate, schema: one('ko', 400), maxTokens: 300,
      prompt: `${this.#context(4)}Translate this${LANGS[h.lang] ? ` ${LANGS[h.lang].name}` : ''} sentence to Korean:\n${h.text}`,
    });
    this.#push('them', ko);
    return { text: h.text, lang: h.lang, langName: LANGS[h.lang]?.ko || '', ko, mine: false };
  }

  // 맥락과 내 말투에 맞는 추천 답변 4개 (한국어)
  async suggest() {
    this.suggesting?.abort(new Error('superseded'));
    this.prepare?.abort();
    const ctrl = this.suggesting = new AbortController();
    const heard = this.#lastHeard();
    if (!heard) return [];
    const past = this.memory.recall(heard);
    const style = this.memory.style();
    const p = [];
    if (style) p.push(`My speaking style: ${LEVEL[style.level]}, about ${style.length} characters per sentence. Things I said:\n${style.recent.map((s) => `- ${s}`).join('\n')}`);
    if (past.length) p.push(`How I answered before in similar situations:\n${past.map(({ item }) => `- Them: ${item.heard} / Me: ${item.ko}`).join('\n')}`);
    const own = past.filter((r) => r.score >= RECALL_AS_IS).slice(0, 2).map((r) => r.item);
    const fixed = own.map((x) => `"${x.ko}"`).join(', ');
    p.push(`${this.#context(8)}${fixed
      ? `Me truly means this: ${fixed}. Write 4 other replies for Me that all stay true to that fact. Never deny it (no "nothing", "I'm fine with anything").`
      : 'Write 4 replies for Me.'}`);
    const { replies } = await this.llm.json('suggest', {
      system: SUGGEST, prompt: p.join('\n\n'), schema: FOUR, priority: PRIORITY.suggest, signal: ctrl.signal, maxTokens: 200, temperature: 0.4,
    });
    const out = own.map((x) => ({ ko: x.ko, learned: true }));
    for (const x of own) if (x.en) this.english.set(x.ko, x.en);
    for (const ko of replies.map((s) => s.trim()).filter(Boolean)) {
      if (out.length < 4 && !out.some((o) => sameText(o.ko, ko))) out.push({ ko, learned: false });
    }
    this.#prepareEnglish(out.map((o) => o.ko));
    return out;
  }

  // 추천 답변을 골랐을 때
  async choose(ko) {
    const answer = await this.#answer(ko);
    this.#commit(answer, 'chosen');
    return answer;
  }

  // 원하는 답이 없어서 직접 한국어로 말했을 때
  async say({ audio, text }) {
    this.last = this.now();
    const ko = audio ? (await this.stt.transcribe(audio, 'ko')).text : String(text || '').trim();
    if (!ko) return { ko: '', en: '', pron: '' };
    const answer = await this.#answer(ko);
    this.#commit(answer, 'spoken');
    return answer;
  }

  async #answer(ko) {
    const en = this.english.get(ko) || await this.#toEnglish(ko, PRIORITY.reply);
    this.english.set(ko, en);
    return { ko, en, pron: pronounce(en) };
  }

  async #toEnglish(ko, priority, signal) {
    const { en } = await this.llm.json('english', {
      system: T_EN, priority, signal, schema: one('en', 300), maxTokens: 150,
      prompt: `${this.#context(4)}Say this in English:\n${ko}`,
    });
    return en.trim();
  }

  // 사용자가 고르기 전에 영어를 미리 만들어 두면 고르는 즉시 보인다
  async #prepareEnglish(list) {
    const ctrl = this.prepare = new AbortController();
    try {
      for (const ko of list) {
        if (this.english.has(ko)) continue;
        const en = await this.#toEnglish(ko, PRIORITY.prepare, ctrl.signal);
        if (!ctrl.signal.aborted) this.english.set(ko, en);
      }
    } catch (e) { if (!ctrl.signal.aborted) console.error('영어 미리 준비 실패:', e.message); }
  }

  #commit({ ko, en }, kind) {
    this.prepare?.abort();
    this.memory.learn({ heard: this.#lastHeard(), ko, en, kind });
    this.#push('me', ko);
  }

  #push(who, ko) {
    this.turns.push({ who, ko });
    this.turns = this.turns.slice(-20);
    this.english.clear();
  }

  // 내 마지막 말 뒤에 상대방이 이어서 한 말들
  #lastHeard() {
    let end = this.turns.length;
    while (end && this.turns[end - 1].who === 'me') end -= 1;
    let start = end;
    while (start && this.turns[start - 1].who === 'them' && end - start < 3) start -= 1;
    return this.turns.slice(start, end).map((t) => t.ko).join(' ');
  }

  #context(n) {
    const t = this.turns.slice(-n);
    return t.length ? `Conversation so far:\n${t.map((x) => `${x.who === 'me' ? 'Me' : 'Them'}: ${x.ko}`).join('\n')}\n\n` : '';
  }
}
