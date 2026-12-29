// Even G2 안경: 화면 그리기, 링·안경다리 조작, 안경 마이크
import {
  AudioInputSource, OsEventTypeList, StartUpPageCreateResult, waitForEvenAppBridge,
  type EvenAppBridge, type EvenHubEvent, type TextContainerProperty,
} from '@evenrealities/even_hub_sdk';
import type { Gesture, Screen } from './controller.ts';

type Box = { id: number; name: string; y: number; h: number; color: number };
// 화면은 576x288, 한 줄 약 27px. 링 조작은 화면마다 한 칸(capture)만 받을 수 있다.
const HOME: Box[] = [
  { id: 1, name: 'heard', y: 0, h: 114, color: 4 },
  { id: 2, name: 'choices', y: 116, h: 142, color: 3 },
  { id: 3, name: 'status', y: 258, h: 30, color: 2 },
];
const ANSWER: Box[] = [
  { id: 4, name: 'answer', y: 0, h: 256, color: 4 },
  { id: 5, name: 'answer-status', y: 258, h: 30, color: 2 },
];
const CAPTURE = new Set([2, 4]);

const texts = (s: Screen) => (s.kind === 'home' ? [s.heard, s.choices, s.status] : [s.body, s.status]).map((t) => t || ' ');

export class Glasses {
  #bridge: EvenAppBridge;
  #kind = '';
  #shown = new Map<number, string>();
  #want: Screen | null = null;
  #busy = false;
  #lastScroll = 0;
  #off: (() => void) | undefined;
  onGesture: (g: Gesture) => void = () => {};
  onAudio: (pcm: Uint8Array, role: string) => void = () => {};
  onExit: () => void = () => {};

  private constructor(bridge: EvenAppBridge) { this.#bridge = bridge; }

  // Even 앱 안에서 열린 게 아니면 null
  static async open(ms: number): Promise<Glasses | null> {
    if (!('flutter_inappwebview' in window)) {
      // 앱이 연결 통로를 조금 늦게 넣어 주는 경우를 기다린다
      const until = Date.now() + ms;
      while (!('flutter_inappwebview' in window) && Date.now() < until) await new Promise((r) => setTimeout(r, 100));
      if (!('flutter_inappwebview' in window)) return null;
    }
    return new Glasses(await waitForEvenAppBridge());
  }

  async start(first: Screen) {
    const boxes = this.#boxes(first);
    const r = await this.#bridge.createStartUpPageContainer({ containerTotalNum: boxes.length, textObject: boxes } as never);
    if (r !== StartUpPageCreateResult.success) throw new Error(`안경 화면을 열지 못했습니다 (${r})`);
    this.#remember(first);
    this.#off = this.#bridge.onEvenHubEvent((e) => this.#event(e));
    if (!await this.#bridge.audioControl(true, AudioInputSource.Glasses)) throw new Error('안경 마이크를 켜지 못했습니다');
  }

  // 가장 최근 화면만 보낸다. 블루투스가 느려도 밀리지 않는다.
  show(s: Screen) { this.#want = s; void this.#flush(); }

  async quit() { await this.#bridge.shutDownPageContainer(1); }

  load(key: string) { return this.#bridge.getLocalStorage(key); }
  save(key: string, value: string) { return this.#bridge.setLocalStorage(key, value); }

  async #flush() {
    if (this.#busy) return;
    this.#busy = true;
    try {
      while (this.#want) {
        const s = this.#want;
        this.#want = null;
        if (s.kind !== this.#kind) {
          const boxes = this.#boxes(s);
          if (await this.#bridge.rebuildPageContainer({ containerTotalNum: boxes.length, textObject: boxes } as never)) this.#remember(s);
        } else {
          const t = texts(s);
          for (const [i, b] of (s.kind === 'home' ? HOME : ANSWER).entries()) {
            if (this.#shown.get(b.id) === t[i]) continue;
            if (await this.#bridge.textContainerUpgrade({ containerID: b.id, containerName: b.name, contentOffset: 0, contentLength: 0, content: t[i] } as never)) this.#shown.set(b.id, t[i]);
          }
        }
      }
    } catch (e) { console.error('안경 화면 갱신 실패', e); } finally { this.#busy = false; }
  }

  #remember(s: Screen) {
    this.#kind = s.kind;
    const t = texts(s);
    this.#shown = new Map((s.kind === 'home' ? HOME : ANSWER).map((b, i) => [b.id, t[i]]));
  }

  #boxes(s: Screen) {
    const t = texts(s);
    return (s.kind === 'home' ? HOME : ANSWER).map((b, i) => ({
      xPosition: 0, yPosition: b.y, width: 576, height: b.h, borderWidth: 0, paddingLength: 2,
      containerID: b.id, containerName: b.name, content: t[i], textColor: b.color, isEventCapture: CAPTURE.has(b.id) ? 1 : 0,
    })) as TextContainerProperty[];
  }

  #event(e: EvenHubEvent) {
    if (e.audioEvent) { this.onAudio(e.audioEvent.audioPcm, e.audioEvent.speakerRole); return; }
    const src = e.textEvent ?? e.listEvent ?? e.sysEvent;
    if (!src || e.sysEvent?.imuData) return;
    const type = src.eventType ?? OsEventTypeList.CLICK_EVENT; // 클릭(0)은 값이 빠져서 올 때가 있다
    if (type === OsEventTypeList.SCROLL_TOP_EVENT || type === OsEventTypeList.SCROLL_BOTTOM_EVENT) {
      if (Date.now() - this.#lastScroll < 200) return; // 한 번 밀 때 여러 번 오는 것을 하나로
      this.#lastScroll = Date.now();
    }
    const map: Partial<Record<OsEventTypeList, Gesture>> = {
      [OsEventTypeList.CLICK_EVENT]: 'click', [OsEventTypeList.DOUBLE_CLICK_EVENT]: 'double',
      [OsEventTypeList.SCROLL_TOP_EVENT]: 'up', [OsEventTypeList.SCROLL_BOTTOM_EVENT]: 'down',
      [OsEventTypeList.LONG_PRESS_EVENT]: 'press', [OsEventTypeList.LONG_PRESS_RELEASE_EVENT]: 'release',
    };
    const g = map[type];
    if (g) this.onGesture(g);
    else if (type === OsEventTypeList.SYSTEM_EXIT_EVENT || type === OsEventTypeList.ABNORMAL_EXIT_EVENT) { this.#off?.(); this.onExit(); }
  }
}
