// 자체 AI 엔진: 듣기 → 번역 → 추천 답변 4개 → 고르기/직접 말하기 → 배우기
import { LANGS } from './languages.js';
import { PRIORITY } from './llm.js';
import { sameText } from './memory.js';
import { describe } from './style.js';
import { collapseRepeats } from './repeats.js';
import { speak } from './speak.js';

const IDLE_RESET = 10 * 60 * 1000;
const RECALL_AS_IS = 0.5; // 이만큼 비슷한 상황이면 예전 내 답을 그대로 추천에 넣는다

const T_KO = `You interpret live conversation for a Korean user. Translate what the other person said into natural spoken Korean (해요체).
- Keep every detail: times, numbers, names, negation, and who does what.
- A question stays a question. Never answer it or add anything.
- Translate idioms by meaning, not word by word.
- Output only the Korean translation on one line.

Examples:
"I'm good, thanks." (offered food) -> 저는 괜찮아요, 감사해요.
"Let me sleep on it." -> 하룻밤 생각해 볼게요.
"你吃饭了吗？" -> 식사하셨어요?
"¿Te importa si abro la ventana?" -> 창문 좀 열어도 될까요?
"お先に失礼します。" -> 먼저 들어가 보겠습니다.
"Ça fait longtemps !" -> 오랜만이에요!
"Ich drücke dir die Daumen." -> 잘되길 응원할게요.
"Ничего страшного." -> 괜찮아요, 별일 아니에요.`;

const T_EN = `You are the English voice of a Korean user talking with someone. Say the user's Korean sentence the way a friendly native speaker would in conversation: short, simple words, contractions.
- Say exactly what the Korean says: same idea, numbers and names. Never swap in a different idea or add anything.
- Korean omits subjects. Work out who is meant from the conversation; usually it is "I" in statements and "you" in questions.
- Output only the English on one line.

Examples:
잘 부탁드려요. -> Nice to meet you. I look forward to working with you.
수고하셨습니다. -> Great work today.
그건 좀 어려울 것 같아요. -> I don't think that'll work.
몇 시쯤 괜찮으세요? -> What time works for you?
제가 살게요. -> It's on me.
다음에 밥 한번 먹어요. -> Let's grab a meal sometime.
한국에서 왔어요. -> I'm from Korea.`;

const SUGGEST = `You write what a Korean user ("Me") could say next to the other person ("Them") in a live conversation.
- Each line is one thing Me says out loud in answer to the last thing Them said.
- Speak only as Me. Never write what Them (the clerk, host, asker) would say, and never throw Them's own question back.
- The four lines differ in intent: 1) yes, or the most helpful direct answer 2) no, or the opposite answer 3) a useful question to Them 4) another option or a warm reaction.
- One short, natural spoken sentence per line, at most 25 characters. Korean only, no labels.
- Never invent facts about Me (allergies, job, age, past experience) or about the place. If the answer is not known, offer both a yes and a no, or ask back.
- What Me said under "Earlier answers" is true. Use it when it fits and never contradict it.
- If "How Me talks" is given, every line must sound like that person wrote it: same speech level, length and favorite expressions. It overrides the tone of the examples below. Otherwise use 해요체.

Examples (4 lines):
Them: 이번 주 토요일에 저희 집들이에 오실래요?
네, 꼭 갈게요!
아쉽지만 토요일은 어려워요.
뭐 사 가면 될까요?
조금 늦게 가도 괜찮을까요?

Them: 죄송한데 그 사이즈는 다 나갔어요.
그럼 다른 색으로 볼게요.
괜찮아요, 다음에 올게요.
언제 다시 들어와요?
다른 매장에는 있을까요?

Them: 전에 여기 와 보신 적 있으세요?
네, 와 봤어요.
아니요, 처음이에요.
여기서 뭐가 제일 유명해요?
추천 좀 해 주세요.

Them: 커피 드실래요?
네, 아이스로 부탁드려요.
저는 괜찮아요, 감사해요.
혹시 차도 있어요?
이따가 마실게요.

Them: 다음 주까지 보고서 끝낼 수 있으세요?
네, 다음 주까지 끝낼게요.
조금 빠듯할 것 같아요.
며칠만 더 주실 수 있을까요?
어떤 부분이 제일 급하세요?

Them: 화장실이 어디예요?
저도 잘 모르겠어요.
같이 찾아봐 드릴까요?
직원분께 물어보시는 게 좋겠어요.
죄송해요, 저도 여기 처음이에요.

Them: 총 45달러입니다. 카드로 하시겠어요, 현금으로 하시겠어요?
카드로 할게요.
현금으로 할게요.
영수증도 주시겠어요?
금액 한 번만 확인해 주세요.

Them: 저 이번에 승진했어요!
와, 정말 축하해요!
그동안 고생 많으셨어요.
언제부터 새로 시작하세요?
축하 파티 해야겠네요!`;

// 영어가 아닌 언어로 답할 때. 예문이 있어야 작은 모델도 말투와 언어를 놓치지 않는다.
const EXAMPLES = {
  zh: ['你几点方便？', '这个可能有点难。', '我请客。', '我是从韩国来的。'],
  ja: ['何時ごろがいいですか？', 'それはちょっと難しそうです。', '私がごちそうします。', '韓国から来ました。'],
  es: ['¿A qué hora te viene bien?', 'Creo que va a ser un poco difícil.', 'Yo invito.', 'Soy de Corea.'],
  fr: ['Vers quelle heure ça vous va ?', 'Je pense que ça va être compliqué.', "C'est moi qui invite.", 'Je viens de Corée.'],
  de: ['Um wie viel Uhr passt es Ihnen?', 'Ich glaube, das wird schwierig.', 'Ich lade Sie ein.', 'Ich komme aus Korea.'],
  ru: ['Во сколько вам удобно?', 'Боюсь, это будет сложно.', 'Я угощаю.', 'Я из Кореи.'],
};
const T_OUT = (lang) => {
  const { name } = LANGS[lang];
  const ko = ['몇 시쯤 괜찮으세요?', '그건 좀 어려울 것 같아요.', '제가 살게요.', '한국에서 왔어요.'];
  return `You are the ${name} voice of a Korean user talking with someone. Say the user's Korean sentence in ${name} the way a friendly native speaker would in conversation: short, simple words, politely.
- Say exactly what the Korean says: same idea, numbers and names. Never swap in a different idea or add anything.
- Korean omits subjects. Work out who is meant from the conversation; usually it is "I" in statements and "you" in questions.
- Output only the ${name} on one line.

Examples:
${ko.map((k, i) => `${k} -> ${EXAMPLES[lang][i]}`).join('\n')}`;
};

const T_SPACE = `Fix the spacing of a Korean sentence. Keep every letter and mark, change only where the spaces are. Output only the sentence.

Examples:
오 늘 저녁 에 시간 괜 찮으세요? -> 오늘 저녁에 시간 괜찮으세요?
저 는 매운 음 식을 잘못 먹 어요. -> 저는 매운 음식을 잘 못 먹어요.
그거 얼마 예요 -> 그거 얼마예요`;
// 글자는 그대로 두고 띄어쓰기만 고를 수 있게 하는 규칙
export const spacingRule = (text) => {
  const c = [...text.replace(/\s+/g, '')];
  return `root ::= ${c.map((x, i) => `${JSON.stringify(x)}${i < c.length - 1 && /[\p{L}\p{N}]/u.test(c[i + 1]) ? ' " "?' : ''}`).join(' ')}`;
};

export class Engine {
  constructor({ stt, llm, memory, voice = null, now = Date.now }) {
    Object.assign(this, { stt, llm, memory, voice, now });
    this.reply = 'auto'; // 내 답변을 말할 언어. 'auto' 면 상대방 언어를 따라간다
    this.reset();
  }

  get out() { return this.reply === 'auto' ? this.partner?.lang || 'en' : this.reply; }

  // 답변 언어를 바꾸면 떠 있는 추천의 발음도 새 언어로 다시 만든다
  setReply(lang) {
    if (lang === this.reply) return;
    this.reply = lang;
    this.english.clear();
    this.prepare?.abort();
    if (this.offered) this.#prepareEnglish(this.offered.list, this.offered.onPron);
  }

  reset() {
    this.turns = [];
    this.partner = null; // 상대방이 쓰는 언어
    this.answered = ''; // 마지막으로 안경에 띄운 영어
    this.english = new Map(); // 추천 답변을 내 답변 언어로 미리 옮겨 둔 것
    this.offered = null; // 지금 떠 있는 추천
    this.prepare?.abort();
    this.suggesting?.abort(new Error('superseded'));
    this.last = this.now();
  }

  // 지시문을 미리 읽혀 두어 첫 대화부터 빠르게
  async warmUp() {
    await this.#korean('Hello.', 'en');
    await this.#toEnglish('안녕하세요.', PRIORITY.prepare);
    await this.#replies('Them: 안녕하세요?\n\n', 1, {});
  }

  // 상대방 말(또는 내가 그냥 한 한국어)을 듣는다. mine=true 면 내가 한 말이라 번역하지 않는다.
  async hear({ audio, heard, text, lang = '', speaker = '', onText }) {
    if (this.now() - this.last > IDLE_RESET) this.reset();
    this.last = this.now();
    const h = heard ?? (audio ? await this.listen(audio, lang) : { text: String(text || '').trim(), lang });
    if (!h.text) return { text: '', lang: h.lang, ko: '', mine: false };
    if (h.loose) { h.text = await this.#space(h.text); h.loose = false; }
    // 목소리로 확실히 알면 그것을, 아니면 안경이 알려 준 것을 믿는다
    speaker = this.voice?.who(h.voice) || speaker;
    const korean = h.lang === 'ko' || (!h.lang && /[가-힣]/.test(h.text));
    const base = { text: h.text, lang: korean ? 'ko' : h.lang, langName: LANGS[korean ? 'ko' : h.lang]?.ko || '' };
    if (korean && speaker === 'other') { this.#push('them', h.text); return { ...base, ko: h.text, mine: false }; }
    if (korean) {
      this.memory.learn({ heard: this.#lastHeard(), ko: h.text, kind: 'spoken' });
      this.#push('me', h.text);
      return { ...base, ko: h.text, mine: true };
    }
    // 안경에 뜬 영어를 내가 따라 읽은 소리는 상대방 말로 치지 않는다
    const read = speaker !== 'other' && !this.#echo(h.text) && this.#read(h.text);
    if (read) { const pron = await speak(read.en, this.out); this.#commit(read, 'chosen'); return { ...base, ko: read.ko, text: read.en, pron, mine: true }; }
    if (speaker === 'self' || (speaker !== 'other' && this.#echo(h.text))) return { ...base, ko: '', mine: true };
    if (h.lang) this.partner = h.lang === this.partner?.lang ? { lang: h.lang, n: this.partner.n + 1 } : { lang: h.lang, n: 1 };
    const ko = await this.#korean(h.text, h.lang, onText && ((partial) => onText({ ...base, ko: partial })));
    this.#push('them', ko);
    return { ...base, ko, mine: false };
  }

  // 상대방이 아직 말하는 중일 때의 중간 번역. 기록에 남기지 않고, 말이 끝나면(signal) 버려진다.
  async interim({ heard: h, signal, onText }) {
    if (signal.aborted || !h.text || h.lang === 'ko' || this.voice?.who(h.voice) === 'self' || this.#echo(h.text) || this.#read(h.text)) return;
    const base = { text: h.text, lang: h.lang, langName: LANGS[h.lang]?.ko || '' };
    onText({ ...base, ko: '' });
    const ko = await this.#korean(h.text, h.lang, (partial) => { if (!signal.aborted) onText({ ...base, ko: partial }); }, { priority: PRIORITY.interim, signal });
    if (!signal.aborted) onText({ ...base, ko, done: true });
  }

  #echo(text) { return !!this.answered && similar(text, this.answered) >= 0.6; }

  // 고르지 않고 추천을 보며 바로 읽었으면 그 추천
  #read(text) {
    const best = [...this.english].map(([ko, en]) => ({ ko, en, score: similar(text, en) })).sort((a, b) => b.score - a.score)[0];
    return best?.score >= 0.7 ? best : null;
  }

  // 짧은 말은 언어를 잘못 짚기 쉬워서, 이미 아는 상대방 언어로 다시 듣는다
  async listen(audio, lang) {
    const h = await this.stt.transcribe(audio, lang);
    const p = this.partner;
    if (lang || !h.text || !p || p.n < 2 || h.seconds > 2.5 || h.lang === p.lang || h.lang === 'ko') return h;
    return this.stt.transcribe(audio, p.lang);
  }

  // 맥락과 내 말투에 맞는 추천 답변 4개 (한국어). onReply 는 하나씩 준비되는 대로,
  // onPron({ ko, en, pron }) 은 그 뒤 각 추천의 영어와 소리 나는 발음이 준비되는 대로 불린다.
  async suggest({ onReply, onPron } = {}) {
    this.suggesting?.abort(new Error('superseded'));
    this.prepare?.abort();
    const ctrl = this.suggesting = new AbortController();
    const heard = this.#lastHeard();
    if (!heard) return [];
    const past = this.memory.recall(heard);
    const style = this.memory.style();
    const p = [];
    const line = ({ item }) => `Them: ${item.heard} / Me: ${item.ko}`;
    const facts = past.filter((r) => r.item.kind !== 'imported');
    const manner = past.filter((r) => r.item.kind === 'imported');
    if (facts.length) p.push(`Earlier answers in similar situations:\n${facts.map(line).join('\n')}`);
    if (manner.length) p.push(`Old chats in similar situations (copy the manner, not the facts):\n${manner.map(line).join('\n')}`);
    if (style) p.push(`How Me talks:\n${describe(style)}\nThings Me said on other occasions (copy the voice, never the sentences):\n${style.recent.map((s) => `- ${s}`).join('\n')}`);
    const own = facts.filter((r) => r.score >= RECALL_AS_IS).slice(0, 2).map((r) => r.item);
    const out = [];
    const add = (ko, learned) => {
      if (!learned && style?.recent.some((x) => sameText(x, ko))) return; // 상관없는 옛말을 그대로 베낀 것
      if (out.length >= 4 || out.some((o) => sameText(o.ko, ko))) return;
      const reply = { ko, learned };
      out.push(reply);
      onReply?.(reply);
    };
    for (const x of own) { if (x.en && (x.enLang || 'en') === this.out) this.english.set(x.ko, x.en); add(x.ko, true); }
    const context = this.#context(8);
    // 배운 사실(알레르기 등)을 뒤집는 추천이 나오면 위험하므로, 지시문 맨 끝에서 한 번 더 못박는다
    p.push(own.length ? `${context}Me truly means this: ${own.map((x) => `"${x.ko}"`).join(', ')}. Every line must state or fit that fact. Never deny it: no "아니요", no "없어요", no "다 괜찮아요".` : context.trim());
    const lines = await this.#replies(`${p.join('\n\n')}\n\n`, 4 - out.length, {
      signal: ctrl.signal,
      level: style && { formal: '하십시오체 (-습니다)', polite: '해요체', casual: '반말, never -요' }[style.level],
      onText: (t) => { for (const l of t.split('\n').slice(0, -1)) if (l.trim()) add(l.trim(), false); },
    });
    for (const l of lines) add(l, false);
    this.offered = { list: out.map((o) => o.ko), onPron };
    this.#prepareEnglish(this.offered.list, onPron);
    return out;
  }

  // 추천 답변을 골랐을 때
  async choose(ko) {
    const answer = await this.#answer(ko);
    this.#commit(answer, 'chosen');
    return answer;
  }

  // 원하는 답이 없어서 직접 한국어로 말했을 때
  async say({ audio, text, onHeard }) {
    this.last = this.now();
    const h = audio ? await this.stt.transcribe(audio, 'ko') : { text: String(text || '').trim() };
    const ko = h.loose ? await this.#space(h.text) : h.text;
    if (ko) this.voice?.add(h.voice); // 링을 누르고 말한 것은 확실히 나
    if (!ko) return { ko: '', en: '', pron: '' };
    onHeard?.(ko);
    const answer = await this.#answer(ko);
    this.#commit(answer, 'spoken');
    return answer;
  }

  // 내 목소리 등록. 3초 넘게 말해야 한다.
  async enroll(audio) {
    const h = await this.stt.transcribe(audio, 'ko');
    if (!h.text || !h.voice || h.seconds < 4) return false;
    this.voice.enroll(h.voice);
    return true;
  }

  async #space(text) {
    if (text.length < 4) return text;
    const [out = text] = await this.llm.lines('space', { system: T_SPACE, rule: spacingRule(text), priority: PRIORITY.reply, maxTokens: 40 + text.length * 2, prompt: `${text} ->` });
    return out.replace(/\s/g, '') === text.replace(/\s/g, '') ? out : text;
  }

  async #answer(ko) {
    const lang = this.out; // 옮기는 사이 답변 언어가 바뀔 수 있다
    const en = this.english.get(ko) || await this.#toEnglish(ko, PRIORITY.reply);
    if (lang === this.out) this.english.set(ko, en);
    return { ko, en, enLang: lang, pron: await speak(en, lang) };
  }

  async #korean(text, lang, onText, { priority = PRIORITY.translate, signal } = {}) {
    const [ko = ''] = await this.llm.lines('translate', {
      system: T_KO, kind: 'korean', priority, signal, maxTokens: Math.min(300, 40 + text.length * 2),
      onText: onText && ((t) => onText(collapseRepeats(t))),
      prompt: `${this.#context(4)}Translate this${LANGS[lang] ? ` ${LANGS[lang].name}` : ''} into Korean:\n${text}`,
    });
    return collapseRepeats(ko);
  }

  async #toEnglish(ko, priority, signal) {
    const [en = ''] = await this.llm.lines('english', {
      system: this.out === 'en' ? T_EN : T_OUT(this.out), kind: this.out === 'en' ? 'english' : `out_${this.out}`, priority, signal, maxTokens: 150,
      prompt: `${this.#context(4)}Me wants to say this in ${LANGS[this.out].name}:\n${ko}`,
    });
    return collapseRepeats(en);
  }

  #replies(context, count, { signal, onText, level }) {
    return this.llm.lines('suggest', {
      system: SUGGEST, kind: 'reply', count, priority: PRIORITY.suggest, signal, onText, maxTokens: 45 * count, temperature: 0.2,
      prompt: `${context}Write ${count} line${count > 1 ? 's' : ''} for Me${level ? ` in ${level}` : ''}.`,
    });
  }

  // 추천마다 영어와 발음을 만들어 고르기 전에도 바로 읽을 수 있게 한다
  async #prepareEnglish(list, onPron) {
    const ctrl = this.prepare = new AbortController();
    try {
      for (const ko of list) {
        const en = this.english.get(ko) || await this.#toEnglish(ko, PRIORITY.prepare, ctrl.signal);
        if (ctrl.signal.aborted) return;
        this.english.set(ko, en);
        const pron = await speak(en, this.out);
        if (ctrl.signal.aborted) return;
        onPron?.({ ko, en, pron });
      }
    } catch (e) { if (!ctrl.signal.aborted) console.error('영어 미리 준비 실패:', e.message); }
  }

  #commit({ ko, en, enLang = this.out }, kind) {
    this.answered = en;
    this.prepare?.abort();
    this.memory.learn({ heard: this.#lastHeard(), ko, en, enLang, kind });
    this.#push('me', ko);
  }

  #push(who, ko) {
    this.turns.push({ who, ko });
    this.turns = this.turns.slice(-20);
    this.english.clear();
    this.offered = null;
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

// 두 영어 문장에 겹치는 단어 비율 (0~1)
function similar(a, b) {
  // 띄어쓰기가 없는 중국어·일본어는 글자끼리 비교한다
  if (/[\u3040-\u30ff\u4e00-\u9fff]/.test(a + b)) [a, b] = [a, b].map((s) => [...s].join(' '));
  const words = (s) => s.toLowerCase().replace(/’/g, "'").replace(/'d\b/g, ' would').replace(/'ll\b/g, ' will').replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'s\b/g, ' is').replace(/[^\p{L}\p{N}' ]/gu, ' ').split(/\s+/).filter(Boolean);
  const x = words(a); const y = new Set(words(b));
  return x.length ? x.filter((w) => y.has(w)).length / Math.max(x.length, y.size * 0.6) : 0;
}
