// 앱의 두뇌: 서버 소식과 링 조작을 받아 "안경에 무엇을 보일지" 를 정한다. 화면이나 기기는 모른다.
export type Reply = { ko: string; learned?: boolean };
export type ServerEvent = { type: string; [k: string]: any };
export type Gesture = 'click' | 'up' | 'down' | 'double' | 'press' | 'release';
export type Command = { type: 'say_start' | 'say_stop' | 'say_cancel' } | { type: 'choose'; ko: string };
export type Screen = { kind: 'home'; heard: string; choices: string; status: string } | { kind: 'answer'; body: string; status: string };

const HEARD_WIDTH = 104; // 번역 칸 4줄에 들어가는 한글 글자 수
const CHOICE_WIDTH = 25; // 추천 한 줄
const width = (s: string) => [...s].reduce((n, c) => n + (c > '\u1100' ? 1 : 0.55), 0);

export function clip(s: string, max: number) {
  if (width(s) <= max) return s;
  let out = '';
  for (const c of s) { if (width(out + c) > max - 1) break; out += c; }
  return `${out}…`;
}

// 길면 가장 최근 말이 보이도록 앞을 자른다
export function tail(s: string, max: number) {
  if (width(s) <= max) return s;
  const chars = [...s];
  while (chars.length && width(chars.join('')) > max - 1) chars.shift();
  return `…${chars.join('')}`;
}

export class Controller {
  view: 'home' | 'recording' | 'thinking' | 'answer' = 'home';
  online = false;
  problem = '';
  speaking = false;
  lang = '';
  past = '';      // 내가 마지막으로 답한 뒤 상대방이 끝낸 말들
  now = '';       // 지금 말하는 중인 문장의 중간 번역
  hearing = '';   // 아직 번역 전인 원문
  replies: Reply[] = [];
  waiting = false; // 추천을 만드는 중
  cursor = -1;    // -1 = 직접 말하기, 0~3 = 추천
  answer: { ko: string; en: string; pron: string } | null = null;
  said = '';
  notice = '';
  answered = false;
  #send: (c: Command) => void;

  constructor(send: (c: Command) => void) { this.#send = send; }

  connection(online: boolean, problem = '') {
    this.online = online;
    this.problem = problem;
    if (!online) { this.speaking = false; this.waiting = false; if (this.view !== 'answer') this.view = 'home'; }
  }

  receive(e: ServerEvent) {
    switch (e.type) {
      case 'speaking': if (e.mode === 'listen') this.speaking = true; break;
      case 'hearing': // 말하는 도중의 실시간 번역
        this.speaking = true;
        this.#partnerSpeaks();
        this.lang = e.langName;
        this.hearing = e.text;
        // 고쳐 쓰는 동안 문장이 줄었다 늘었다 깜빡이지 않게, 더 길어지거나 다 됐을 때만 바꾼다
        if (e.ko && (e.done || e.ko.length >= this.now.length)) this.now = e.ko;
        break;
      case 'heard':
        this.speaking = false;
        this.#partnerSpeaks();
        this.lang = e.langName;
        this.past = `${this.past} ${e.ko}`.trim();
        this.now = ''; this.hearing = '';
        this.replies = []; this.cursor = -1; this.waiting = true;
        break;
      case 'mine': this.speaking = false; this.now = ''; this.hearing = ''; if (e.ko) this.answered = true; break;
      case 'quiet': this.speaking = false; this.now = ''; this.hearing = ''; break;
      case 'reply': if (this.replies.length < 4) this.replies = [...this.replies, { ko: e.ko, learned: e.learned }]; break;
      case 'replies': this.replies = e.replies; this.waiting = false; break;
      case 'recording': this.view = 'recording'; this.said = ''; this.speaking = false; break;
      case 'thinking': this.view = 'thinking'; break;
      case 'said': this.said = e.ko; break;
      case 'answer': this.answer = { ko: e.ko, en: e.en, pron: e.pron }; this.view = 'answer'; this.answered = true; this.cursor = -1; this.notice = ''; break;
      case 'nothing': this.view = 'home'; this.notice = '말소리를 못 들었어요'; break;
      case 'cancelled': this.view = 'home'; break;
      case 'error': this.notice = e.error; if (this.view === 'thinking') this.view = 'home'; this.waiting = false; break;
    }
  }

  // true 를 돌려주면 앱을 끝내 달라는 뜻
  gesture(g: Gesture): boolean {
    if (g === 'double') {
      if (this.view === 'home') return true;
      if (this.view === 'recording') this.#send({ type: 'say_cancel' });
      this.view = 'home';
      return false;
    }
    if (g === 'release') { if (this.view === 'recording') this.#send({ type: 'say_stop' }); return false; }
    if (!this.online) return false;
    if (g === 'press') { if (this.view === 'home' || this.view === 'answer') this.#record(); return false; }
    if (this.view === 'recording') { if (g === 'click') this.#send({ type: 'say_stop' }); return false; }
    if (this.view === 'thinking') return false;
    if (this.view === 'answer') { if (g === 'click') this.view = 'home'; return false; }
    const n = this.replies.length;
    if (g === 'down') this.cursor = this.cursor + 1 >= n ? -1 : this.cursor + 1;
    if (g === 'up') this.cursor = this.cursor < 0 ? n - 1 : this.cursor - 1;
    if (g === 'click') {
      const pick = this.replies[this.cursor];
      if (!pick) this.#record();
      else { this.view = 'thinking'; this.said = pick.ko; this.#send({ type: 'choose', ko: pick.ko }); }
    }
    return false;
  }

  screen(): Screen {
    if (this.view === 'recording') return { kind: 'answer', body: '● 한국어로 말하세요', status: '다 말하면 저절로 끝나요 · 두 번 눌러 취소' };
    if (this.view === 'thinking') return { kind: 'answer', body: `${this.said}\n\n영어로 바꾸는 중…`, status: '' };
    if (this.view === 'answer' && this.answer) {
      const { ko, en, pron } = this.answer;
      return { kind: 'answer', body: `${ko}\n${en}\n${pron}`, status: '누르면 돌아가기' };
    }
    const heard = `${this.past} ${this.now || (this.hearing && !this.now ? '…' : '')}`.trim();
    const rows = this.replies.map((r, i) => `${this.cursor === i ? '▶' : '　'}${i + 1} ${clip(r.ko, CHOICE_WIDTH)}`);
    if (this.waiting && rows.length < 4) rows.push('　추천 답변 만드는 중…');
    while (rows.length < 4) rows.push(' ');
    rows.push(`${this.cursor < 0 ? '▶' : '　'}● 직접 말하기`);
    return {
      kind: 'home',
      heard: heard ? tail(heard, HEARD_WIDTH) : '상대방이 말하면 바로 번역해 드려요',
      choices: rows.join('\n'),
      status: this.#status(),
    };
  }

  #status() {
    if (!this.online) return this.problem || 'AI 에 연결하는 중…';
    if (this.speaking) return `◆ ${this.lang ? `${this.lang} ` : ''}듣고 번역하는 중`;
    return this.notice || `○ 듣는 중${this.lang ? ` · ${this.lang}` : ''}`;
  }

  #record() { this.view = 'recording'; this.said = ''; this.notice = ''; this.#send({ type: 'say_start' }); }

  // 내가 답한 뒤 상대방이 새로 말하면 화면을 비우고 처음부터 보여 준다
  #partnerSpeaks() {
    if (this.answered) { this.past = ''; this.now = ''; this.replies = []; this.cursor = -1; this.waiting = false; this.answered = false; }
    if (this.view === 'answer') this.view = 'home';
    this.notice = '';
  }
}
