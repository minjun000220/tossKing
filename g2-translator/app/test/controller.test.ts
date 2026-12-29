import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Controller, clip, tail, type Command } from '../src/controller.ts';

const make = () => { const sent: Command[] = []; const c = new Controller((m) => sent.push(m)); c.connection(true); return { c, sent }; };
const home = (c: Controller) => { const s = c.screen(); assert.equal(s.kind, 'home'); return s as Extract<typeof s, { kind: 'home' }>; };
const four = ['네, 좋아요.', '내일은 어려워요.', '몇 시예요?', '어디서요?'].map((ko) => ({ ko }));

test('말하는 도중에도 번역이 갱신되고, 끝나면 최종 번역으로 바뀐다', () => {
  const { c } = make();
  c.receive({ type: 'speaking', mode: 'listen' });
  c.receive({ type: 'hearing', text: 'Would you', lang: 'en', langName: '영어', ko: '' });
  assert.equal(home(c).heard, '…');
  c.receive({ type: 'hearing', text: 'Would you like dinner', lang: 'en', langName: '영어', ko: '저녁 드실래요?' });
  assert.equal(home(c).heard, '저녁 드실래요?');
  c.receive({ type: 'hearing', text: 'Would you like dinner tomorrow', lang: 'en', langName: '영어', ko: '내' });
  assert.equal(home(c).heard, '저녁 드실래요?', '새 번역이 짧은 동안은 먼저 것을 보여 준다');
  c.receive({ type: 'hearing', text: 'Dinner?', lang: 'en', langName: '영어', ko: '저녁요?', done: true });
  assert.equal(home(c).heard, '저녁요?');
  assert.match(home(c).status, /영어 듣고 번역하는 중/);
  c.receive({ type: 'heard', text: '...', lang: 'en', langName: '영어', ko: '내일 저녁 드실래요?' });
  assert.equal(home(c).heard, '내일 저녁 드실래요?');
  assert.match(home(c).choices, /추천 답변 만드는 중/);
});

test('처음 커서는 직접 말하기라서 링을 누르면 바로 녹음한다', () => {
  const { c, sent } = make();
  c.gesture('click');
  assert.deepEqual(sent, [{ type: 'say_start' }]);
  c.gesture('click');
  assert.deepEqual(sent.at(-1), { type: 'say_stop' });
});

test('추천을 골라 누르면 한국어, 영어, 발음이 세 줄로 나온다', () => {
  const { c, sent } = make();
  c.receive({ type: 'heard', langName: '영어', ko: '갈래요?', text: '' });
  c.receive({ type: 'replies', replies: four });
  c.gesture('down'); c.gesture('down'); c.gesture('click');
  assert.deepEqual(sent, [{ type: 'choose', ko: '내일은 어려워요.' }]);
  c.receive({ type: 'answer', ko: '내일은 어려워요.', en: "Tomorrow doesn't work.", pron: '투마로 더즌 월크.' });
  const s = c.screen();
  assert.equal(s.kind === 'answer' && s.body, "내일은 어려워요.\nTomorrow doesn't work.\n투마로 더즌 월크.");
});

test('답한 뒤 상대방이 말하면 저절로 번역 화면으로 돌아오고 새로 시작한다', () => {
  const { c } = make();
  c.receive({ type: 'heard', langName: '영어', ko: '옛말', text: '' });
  c.receive({ type: 'replies', replies: four });
  c.receive({ type: 'answer', ko: 'ㄱ', en: 'a', pron: 'ㄴ' });
  c.receive({ type: 'hearing', langName: '영어', text: 'Great', ko: '잘됐네요' });
  assert.equal(home(c).heard, '잘됐네요');
  assert.doesNotMatch(home(c).choices, /네, 좋아요/);
});

test('녹음 중 두 번 누르면 취소, 첫 화면에서 두 번 누르면 끝내기', () => {
  const { c, sent } = make();
  c.gesture('press');
  assert.equal(c.gesture('double'), false);
  assert.deepEqual(sent.at(-1), { type: 'say_cancel' });
  assert.equal(c.gesture('double'), true);
});

test('연결이 끊기면 알려 주고 링을 눌러도 녹음하지 않는다', () => {
  const { c, sent } = make();
  c.connection(false, 'AI 에 다시 연결하는 중…');
  c.gesture('click');
  assert.equal(sent.length, 0);
  assert.match(home(c).status, /다시 연결/);
});

test('칸을 넘는 글은 줄이고, 번역은 최근 말이 보이게 한다', () => {
  assert.equal(clip('가'.repeat(30), 25), `${'가'.repeat(24)}…`);
  assert.match(tail(`옛말${'가'.repeat(120)}끝`, 104), /^….*끝$/);
  assert.equal(clip('짧다', 25), '짧다');
});
