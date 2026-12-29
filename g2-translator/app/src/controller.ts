// 앱의 두뇌: 서버 소식과 링 조작을 받아 "안경에 무엇을 보일지" 를 정한다. 화면이나 기기는 모른다.
export type Reply = { ko: string; learned?: boolean; pron?: string };
export type ServerEvent = { type: string; [k: string]: any };
export type Gesture = 'click' | 'up' | 'down' | 'double' | 'press' | 'release';
export type Command = { type: 'say_start' | 'say_stop' | 'say_cancel' } | { type: 'choose'; ko: string };
export type Screen = { kind: 'home'; heard: string; menu: string; status: string } | { kind: 'pick'; heard: string; side: string; list: string } | { kind: 'answer'; body: string; status: string };

const HEARD_WIDTH = 104; // 번역 칸 4줄에 들어가는 한글 글자 수
const PICK_HEARD_WIDTH = 50; // 추천이 떠 있을 때 번역 칸 2줄
const ROW_WIDTH = 32; // 추천의 뜻 또는 발음 한 줄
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

// 발음만 볼 때는 두 줄까지 쓴다. 낱말 가운데서 끊기지 않게 나눈다.
export function twoLines(s: string, max: number) {
  if (width(s) <= max) return [s, ''];
  let first = '';
  for (const w of s.split(' ')) { if (width(`${first} ${w}`) > max) break; first = `${first} ${w}`.trim(); }
  return first ? [first, clip(s.slice(first.length).trim(), max)] : [clip(s, max), ''];
}

export const ENROLL = '안녕하세요, 반갑습니다. 저는 한국에서 왔고 오늘은 친구를 만나러 왔어요. 이 근처에 맛있는 식당이 있나요?';

// list = 추천에만, all = 추천과 내 답변 모두, none = 발음만
export type Meaning = 'list' | 'all' | 'none';

export class Controller {
  meaning: Meaning = 'list'; // 한국어 뜻을 어디에 보여 줄지
  enrolling = false;
  view: 'home' | 'recording' | 'thinking' | 'answer' | 'full' = 'home';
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

  // 발음이 먼저 와 있었으면 잃지 않는다
  #merge(list: Reply[]) { this.replies = list.map((r) => ({ ...r, pron: r.pron ?? this.replies.find((x) => x.ko === r.ko)?.pron })); }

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
      case 'mine': this.speaking = false; this.now = ''; this.hearing = ''; if (e.ko) { this.answered = true; this.cursor = -1; } break;
      case 'quiet': this.speaking = false; this.now = ''; this.hearing = ''; break;
      case 'reply': if (this.replies.length < 4) this.replies = [...this.replies, { ko: e.ko, learned: e.learned }]; break;
      case 'replies': this.#merge(e.replies); this.waiting = false; break;
      case 'pron': this.replies = this.replies.map((r) => (r.ko === e.ko ? { ...r, pron: e.pron } : r)); break;
      case 'recording': this.enrolling = !!e.enroll; this.view = 'recording'; this.said = ''; this.speaking = false; break;
      case 'thinking': this.view = 'thinking'; break;
      case 'said': this.said = e.ko; break;
      case 'answer': this.answer = { ko: e.ko, en: e.en, pron: e.pron }; this.view = 'answer'; this.answered = true; this.cursor = -1; this.notice = ''; break;
      case 'nothing': this.view = 'home'; this.notice = '말소리를 못 들었어요'; break;
      case 'enrolled': this.view = 'home'; this.notice = e.ok ? '내 목소리를 기억했어요' : '너무 짧아요. 다시 등록해 주세요'; break;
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
    if (g === 'press') { if (this.view === 'home' || this.view === 'answer' || this.view === 'full') this.#record(); return false; }
    if (this.view === 'recording') { if (g === 'click') this.#send({ type: 'say_stop' }); return false; }
    if (this.view === 'thinking') return false;
    if (this.view === 'answer' || this.view === 'full') { if (g !== 'up') this.view = 'home'; return false; }
    const n = this.replies.length;
    if (g === 'down') this.cursor = this.cursor + 1 >= n ? -1 : this.cursor + 1;
    // 맨 위(직접 말하기)에서 더 올리면, 줄여서 보여 준 번역을 전부 보여 준다
    if (g === 'up' && this.cursor < 0 && n && width(this.past) > PICK_HEARD_WIDTH) { this.view = 'full'; return false; }
    if (g === 'up') this.cursor = this.cursor < 0 ? n - 1 : this.cursor - 1;
    if (g === 'click') {
      const pick = this.replies[this.cursor];
      if (!pick) this.#record();
      else { this.view = 'thinking'; this.said = pick.ko; this.#send({ type: 'choose', ko: pick.ko }); }
    }
    return false;
  }

  screen(): Screen {
    if (this.view === 'recording' && this.enrolling) return { kind: 'answer', body: `● 끊지 말고 읽어 주세요\n\n${ENROLL}`, status: '다 읽으면 저절로 끝나요 · 두 번 눌러 취소' };
    if (this.view === 'recording') return { kind: 'answer', body: '● 한국어로 말하세요', status: '다 말하면 저절로 끝나요 · 두 번 눌러 취소' };
    if (this.view === 'thinking') return { kind: 'answer', body: this.meaning !== 'all' ? '바꾸는 중…' : `${this.said}\n\n바꾸는 중…`, status: '' };
    if (this.view === 'answer' && this.answer) {
      const { ko, en, pron } = this.answer;
      return { kind: 'answer', body: this.meaning !== 'all' ? pron : `${ko}\n${en}\n${pron}`, status: '누르면 돌아가기' };
    }
    if (this.view === 'full') return { kind: 'answer', body: tail(this.past, 240), status: '누르면 돌아가기' };
    const mic = `${this.cursor < 0 ? '▶' : '　'}●`;
    // 상대방이 새로 말하는 동안에는 번역을 크게 보여 준다
    if (this.replies.length && !this.now && !this.hearing) {
      const row = (r: Reply, i: number) => {
        const [a, b] = twoLines(r.pron || '…', ROW_WIDTH);
        return `${this.cursor === i ? '▶' : '　'}${i + 1} ${a}\n　  ${b}`;
      };
      const list = this.meaning === 'none' ? this.replies.map(row) : this.replies.map((r, i) => `${this.cursor === i ? '▶' : '　'}${i + 1} ${clip(r.ko, ROW_WIDTH)}\n　  ${r.pron ? clip(r.pron, ROW_WIDTH) : '…'}`);
      return { kind: 'pick', heard: tail(this.past, PICK_HEARD_WIDTH), side: `${mic} 말하기\n${this.#mark()}`, list: list.join('\n') };
    }
    const heard = `${this.past} ${this.now || (this.hearing ? '…' : '')}`.trim();
    return { kind: 'home', heard: heard ? tail(heard, HEARD_WIDTH) : '상대방이 말하면 바로 번역해 드려요', menu: `${mic} 직접 말하기`, status: this.#status() };
  }

  // 추천 화면의 좁은 칸에 넣는 짧은 상태
  #mark() { return !this.online ? '× 연결 끊김' : this.speaking ? '◆ 듣는 중' : this.notice ? '! 다시' : '○ 대기 중'; }

  #status() {
    if (!this.online) return this.problem || 'AI 에 연결하는 중…';
    if (this.speaking) return `◆ ${this.lang ? `${this.lang} ` : ''}듣고 번역하는 중`;
    if (this.waiting) return '추천 답변 만드는 중…';
    return this.notice || `○ 듣는 중${this.lang ? ` · ${this.lang}` : ''}`;
  }

  #record() { this.view = 'recording'; this.said = ''; this.notice = ''; this.enrolling = false; this.#send({ type: 'say_start' }); }

  // 내가 답한 뒤 상대방이 새로 말하면 화면을 비우고 처음부터 보여 준다
  #partnerSpeaks() {
    if (this.answered) { this.past = ''; this.now = ''; this.replies = []; this.cursor = -1; this.waiting = false; this.answered = false; }
    if (this.view === 'answer' || this.view === 'full') this.view = 'home';
    this.notice = '';
  }
}
