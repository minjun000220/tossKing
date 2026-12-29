// AI 서버와의 실시간 연결. 끊기면 스스로 다시 붙는다.
import type { ServerEvent } from './controller.ts';

import type { Meaning } from './controller.ts';

export type Settings = { server: string; token: string; lang: string; reply: string; meaning: Meaning };

export class Client {
  #ws: WebSocket | null = null;
  #retry = 500;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #role = '';
  #closed = false;
  settings: Settings;
  onEvent: (e: ServerEvent) => void;
  onState: (online: boolean, problem: string) => void;

  constructor(settings: Settings, onEvent: Client['onEvent'], onState: Client['onState']) {
    this.settings = settings; this.onEvent = onEvent; this.onState = onState;
  }

  connect() {
    clearTimeout(this.#timer);
    this.#closed = false;
    const old = this.#ws;
    this.#ws = null;
    old?.close();
    let ws: WebSocket;
    try { ws = new WebSocket(`${this.settings.server.replace(/^http/, 'ws').replace(/\/+$/, '')}/live`); } catch { this.onState(false, 'AI 주소가 잘못되었어요'); return; }
    this.#ws = ws;
    let problem = ''; let ready = false;
    ws.onopen = () => ws.send(JSON.stringify({ type: 'auth', token: this.settings.token, lang: this.settings.lang, reply: this.settings.reply }));
    ws.onmessage = (m) => {
      if (this.#ws !== ws) return;
      const e = JSON.parse(m.data);
      if (e.type === 'ready') { ready = true; this.#retry = 500; this.#role = ''; this.onState(true, ''); } else if (!ready && e.type === 'error') problem = e.error;
      else this.onEvent(e);
    };
    ws.onclose = () => {
      if (this.#ws !== ws || this.#closed) return;
      this.onState(false, problem || 'AI 에 다시 연결하는 중…');
      this.#timer = setTimeout(() => this.connect(), this.#retry);
      this.#retry = Math.min(8000, this.#retry * 2);
    };
  }

  close() { this.#closed = true; clearTimeout(this.#timer); this.#ws?.close(); }

  send(m: object) { if (this.#ws?.readyState === WebSocket.OPEN) this.#ws.send(JSON.stringify(m)); }

  setLang(lang: string) { this.settings.lang = lang; this.send({ type: 'lang', lang }); }

  setReply(lang: string) { this.settings.reply = lang; this.send({ type: 'reply_lang', lang }); }

  audio(pcm: Uint8Array, role = '') {
    const ws = this.#ws;
    // 연결이 느려 밀리면 오래된 소리를 쌓지 않는다 (약 4초)
    if (ws?.readyState !== WebSocket.OPEN || ws.bufferedAmount > 128000) return;
    if (role !== this.#role) { this.#role = role; this.send({ type: 'role', role }); }
    ws.send(pcm as Uint8Array<ArrayBuffer>);
  }
}
