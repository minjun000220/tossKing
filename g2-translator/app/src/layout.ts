// 안경 화면(576x288)의 칸 배치. 안경과 노트북 시험 화면이 함께 쓴다. 한 줄은 약 27px 이다.
import type { Screen } from './controller.ts';

export type Box = { id: number; name: string; x: number; y: number; w: number; h: number; color: number; capture?: boolean };

export const LAYOUT: Record<Screen['kind'], Box[]> = {
  home: [
    { id: 1, name: 'heard', x: 0, y: 0, w: 576, h: 114, color: 4 },
    { id: 2, name: 'menu', x: 0, y: 224, w: 576, h: 32, color: 3, capture: true },
    { id: 3, name: 'status', x: 0, y: 258, w: 576, h: 30, color: 2 },
  ],
  // 추천 4개를 뜻 + 발음 두 줄씩 보여 준다
  pick: [
    { id: 6, name: 'pick-heard', x: 0, y: 0, w: 456, h: 59, color: 3 },
    { id: 7, name: 'pick-side', x: 460, y: 0, w: 116, h: 59, color: 3 },
    { id: 8, name: 'pick-list', x: 0, y: 62, w: 576, h: 226, color: 4, capture: true },
  ],
  answer: [
    { id: 4, name: 'answer', x: 0, y: 0, w: 576, h: 256, color: 4, capture: true },
    { id: 5, name: 'answer-status', x: 0, y: 258, w: 576, h: 30, color: 2 },
  ],
};

// 빈 글은 칸이 사라질 수 있어 빈칸 하나로 채운다
export const texts = (s: Screen) => (s.kind === 'home' ? [s.heard, s.menu, s.status] : s.kind === 'pick' ? [s.heard, s.side, s.list] : [s.body, s.status]).map((t) => t || ' ');
