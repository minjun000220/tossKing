import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Memory } from '../engine/memory.js';
import { Scheduler } from '../engine/llm.js';
import { Engine } from '../engine/index.js';
import { decodeAudio, normalize, rms } from '../engine/audio.js';
import { collapseRepeats } from '../engine/repeats.js';
import { guessLang } from '../engine/languages.js';
import { spacingRule } from '../engine/index.js';
import { speak } from '../engine/speak.js';
import { Voice } from '../engine/voice.js';
import { analyze } from '../engine/style.js';
import { myReplies } from '../engine/kakao.js';
import { createServer } from '../server.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 가짜 언어 모델: 어떤 지시를 받았는지 기록만 한다
function fakeLlm() {
  const calls = [];
  return {
    calls, device: 'test',
    async lines(task, o) {
      calls.push({ task, ...o });
      await sleep(1);
      if (o.signal?.aborted) throw o.signal.reason;
      if (task === 'translate') { o.onText?.('번역 중'); return [o.prompt.split('\n').at(-1)]; }
      if (task === 'english') return [`Water ${calls.length}.`];
      const r = ['네, 좋아요.', '아니요, 괜찮아요.', '언제요?', '다음에 해요.'].slice(0, o.count);
      o.onText?.(`${r[0]}\n${r[1] ?? ''}`);
      return r;
    },
  };
}
const make = (memory = new Memory()) => { const llm = fakeLlm(); return { llm, memory, e: new Engine({ llm, memory, stt: null }) }; };

test('비슷한 상황에서 내가 했던 답을 추천에 먼저 넣는다', async () => {
  const { e, memory } = make();
  memory.learn({ heard: '좋아요! 못 드시는 거 있으세요?', ko: '땅콩 알레르기가 있어요', en: 'I have a peanut allergy.', kind: 'spoken' });
  for (let i = 0; i < 20; i++) memory.learn({ heard: `주말에 ${i}번 버스 타고 어디 가세요?`, ko: `집에 가요 ${i}`, kind: 'spoken' });
  await e.hear({ text: '안녕하세요! 못 드시는 음식 있으세요?', lang: 'en' });
  const r = await e.suggest();
  assert.deepEqual(r[0], { ko: '땅콩 알레르기가 있어요', learned: true });
  assert.equal(r.length, 4);
});

test('상관없는 상황에서는 예전 답을 넣지 않는다', async () => {
  const { e, memory } = make();
  memory.learn({ heard: '못 드시는 거 있으세요?', ko: '땅콩 알레르기가 있어요', kind: 'spoken' });
  await e.hear({ text: '지하철역이 어디예요?', lang: 'en' });
  assert.ok((await e.suggest()).every((x) => !x.learned));
});

test('말투는 직접 말한 문장으로만 배운다', () => {
  const m = new Memory();
  for (const ko of ['그건 어렵습니다', '내일 가겠습니다.', '감사합니다!']) m.learn({ ko, kind: 'spoken' });
  for (const ko of ['좋아요', '네 그래요', '갈게요', '몰라요']) m.learn({ ko, kind: 'chosen' });
  assert.equal(m.style().level, 'formal');
});

test('기억은 파일에 남고 지울 수 있다', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mem-')), 'a/m.json');
  const x = new Memory(f).learn({ heard: '안녕', ko: '반가워요', kind: 'spoken' });
  const again = new Memory(f);
  assert.equal(again.items[0].ko, '반가워요');
  assert.equal(again.remove(x.id), true);
  assert.equal(new Memory(f).items.length, 0);
});

test('한국어가 들리면 내 말로 배우고 번역하지 않는다', async () => {
  const { e, llm, memory } = make();
  const r = await e.hear({ text: '저는 커피 마실게요', lang: 'ko' });
  assert.equal(r.mine, true);
  assert.equal(llm.calls.length, 0);
  assert.equal(memory.items.length, 1);
});

test('고른 답은 미리 만든 영어를 쓰고, 직접 말한 답과 함께 배운다', async () => {
  const { e, llm, memory } = make();
  await e.hear({ text: '커피 드실래요?', lang: 'en' });
  const [a] = await e.suggest();
  await sleep(50);
  const before = llm.calls.length;
  const r = await e.choose(a.ko);
  assert.equal(llm.calls.length, before);
  assert.match(r.pron, /^워럴/);
  await e.say({ text: '물 주세요' });
  assert.deepEqual(memory.items.map((x) => [x.heard, x.kind]), [['커피 드실래요?', 'chosen'], ['커피 드실래요?', 'spoken']]);
});

test('급한 일이 덜 급한 일을 밀어내고, 밀린 일은 다시 한다', async () => {
  const s = new Scheduler(); const log = [];
  const job = (name, ms) => async (sig) => { log.push(name); for (let i = 0; i < ms; i++) { await sleep(1); if (sig.aborted) throw sig.reason; } return name; };
  const low = s.run(0, job('low', 20)); await sleep(3);
  const high = s.run(3, job('high', 2));
  assert.deepEqual(await Promise.all([low, high]), ['low', 'high']);
  assert.deepEqual(log, ['low', 'high', 'low']);
});

test('취소한 일은 실패로 끝나고 다음 일을 막지 않는다', async () => {
  const s = new Scheduler(); const c = new AbortController();
  const p = s.run(1, async (sig) => { await sleep(5); if (sig.aborted) throw sig.reason; }, c.signal);
  c.abort(new Error('superseded'));
  await assert.rejects(p, /superseded/);
  assert.equal(await s.run(0, async () => 'ok'), 'ok');
});

test('안경 PCM 과 WAV 를 읽는다', () => {
  const pcm = Buffer.alloc(4); pcm.writeInt16LE(16384, 0); pcm.writeInt16LE(-16384, 2);
  assert.deepEqual([...decodeAudio(pcm).samples], [0.5, -0.5]);
  assert.throws(() => decodeAudio(Buffer.from('RIFF0000WAVE')), /소리 데이터/);
});

test('서버: 암호 확인, 잘못된 요청 처리', async (t) => {
  const { e } = make();
  const srv = createServer(e, { token: 'secret' }).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  const call = (p, o = {}, tok = 'secret') => fetch(`http://127.0.0.1:${srv.address().port}${p}`, { ...o, headers: { authorization: `Bearer ${tok}`, ...o.headers } });
  const json = (b) => ({ method: 'POST', body: JSON.stringify(b), headers: { 'content-type': 'application/json' } });
  assert.equal((await call('/health', {}, 'nope')).status, 401);
  assert.equal((await call('/hear?lang=xx', json({ text: 'a' }))).status, 400);
  assert.equal((await call('/choose', json({}))).status, 400);
  assert.equal((await call('/hear', { method: 'POST', body: '{', headers: { 'content-type': 'application/json' } })).status, 400);
  assert.equal((await call('/memory', { method: 'DELETE' })).status, 400);
  assert.equal((await (await call('/hear?lang=en', json({ text: 'Hello' }))).json()).langName, '영어');
  assert.equal((await (await call('/suggest', { method: 'POST' })).json()).replies.length, 4);
});

test('추천은 하나씩 먼저 보내고, 배운 답은 맨 앞에 온다', async () => {
  const { e, memory, llm } = make();
  memory.learn({ heard: '못 드시는 거 있으세요?', ko: '땅콩 알레르기가 있어요', kind: 'spoken' });
  await e.hear({ text: '못 드시는 거 있으세요?', lang: 'en' });
  const seen = [];
  const all = await e.suggest({ onReply: (r) => seen.push(r) });
  assert.deepEqual(seen, all);
  assert.equal(all.length, 4);
  assert.equal(all[0].learned, true);
  assert.equal(llm.calls.find((c) => c.task === 'suggest').count, 3);
});

test('서버: stream=1 이면 한 줄씩 보내고 done 으로 끝난다', async (t) => {
  const srv = createServer(make().e).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  const post = async (p, b) => (await (await fetch(`http://127.0.0.1:${srv.address().port}${p}`, { method: 'POST', body: JSON.stringify(b), headers: { 'content-type': 'application/json' } })).text()).trim().split('\n').map((l) => JSON.parse(l));
  const h = await post('/hear?lang=en&stream=1', { text: 'Hi' });
  assert.equal(h[0].ko, '번역 중');
  assert.deepEqual([h.at(-1).ko, h.at(-1).done], ['Hi', true]);
  const s = await post('/suggest?stream=1', {});
  assert.equal(s[0].ko, '네, 좋아요.');
  assert.equal(s.at(-1).replies.length, 4);
});

test('작은 소리는 키우고, 같은 문장이 되풀이된 인식은 하나로 줄인다', () => {
  const quiet = Float32Array.from({ length: 16000 }, (_, i) => Math.sin(i * 0.1) * 0.001);
  assert.ok(rms(normalize(quiet)) > 0.05);
  assert.equal(collapseRepeats('Was machst du heute? Was machst du heute? Was machst'), 'Was machst du heute?');
  assert.equal(collapseRepeats('네. 네. 알겠어요.'), '네. 네. 알겠어요.');
});

test('안경에 뜬 영어를 내가 읽은 소리는 번역하지 않는다', async () => {
  const { e } = make();
  await e.hear({ text: '커피 드실래요?', lang: 'en' });
  await e.say({ text: '물 주세요' });
  e.answered = "I'll have some water, please.";
  assert.equal((await e.hear({ text: 'I will have some water please', lang: 'en' })).mine, true);
  assert.equal((await e.hear({ text: 'Would you like ice with that?', lang: 'en' })).mine, false);
  assert.equal((await e.hear({ text: 'Would you like ice?', lang: 'en', speaker: 'self' })).mine, true);
});

test('상대방이 한국어로 말하면 내 말투로 배우지 않는다', async () => {
  const { e, memory } = make();
  const r = await e.hear({ text: '어디서 오셨습니까?', lang: 'ko', speaker: 'other' });
  assert.equal(r.mine, false);
  assert.equal(memory.items.length, 0);
});

test('짧은 말의 언어를 잘못 짚으면 상대방 언어로 다시 듣는다', async () => {
  const { e } = make();
  await e.hear({ text: 'a', lang: 'de' }); await e.hear({ text: 'b', lang: 'de' });
  e.stt = { transcribe: async (_, lang) => (lang ? { text: 'Ja, genau.', lang, seconds: 1 } : { text: 'Ya, now.', lang: 'en', seconds: 1 }) };
  assert.equal((await e.hear({ audio: {} })).text, 'Ja, genau.');
});

test('대화 방식까지 분석한다', () => {
  const s = analyze(['아 그건 좀 힘들 것 같아', '아 진짜? 언제 볼까?', '오 좋아 ㅋㅋ', '몇 시에 볼까?', '난 상관없어 ㅋㅋ']);
  assert.equal(s.level, 'casual');
  assert.deepEqual(s.openers, ['아']);
  assert.ok(s.endings.includes('ㅋㅋ') && s.asksBack >= 0.3);
});

test('카카오톡 대화에서 내 말만, 직전 상대방 말과 함께 배운다', () => {
  const pc = '[지수] [오후 3:10] 내일 뭐해?\n[민준] [오후 3:11] 나 집에 있을 듯\n[민준] [오후 3:11] 왜?\n[민준] [오후 3:12] 사진\n[지수] [오후 3:12] 영화 보자';
  assert.deepEqual(myReplies(pc, '민준').replies, [{ heard: '내일 뭐해?', ko: '나 집에 있을 듯 왜?' }]);
  const phone = '2026년 12월 3일 오후 3:10, 지수 : 밥 먹었어?\n2026. 12. 3. 오후 3:11, 민준 : 아직 ㅋㅋ';
  assert.deepEqual(myReplies(phone, '민준').replies, [{ heard: '밥 먹었어?', ko: '아직 ㅋㅋ' }]);
});

test('가져온 옛 대화는 말투로만 쓰고 사실로 추천하지 않는다', async () => {
  const { e, memory } = make();
  memory.learnMany([{ heard: '내일 뭐해?', ko: '나 부산 가', kind: 'imported' }]);
  await e.hear({ text: '내일 뭐해?', lang: 'en' });
  assert.ok((await e.suggest()).every((x) => !x.learned));
});

test('실시간 통로: 암호가 맞아야 열리고, 고르면 답이 온다', async (t) => {
  const { e } = make();
  const open = (emit) => ({ push() {}, choose: async (ko) => emit({ type: 'answer', ...await e.choose(ko) }) });
  const srv = createServer(e, { token: 'secret', live: open }).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  const talk = (...send) => new Promise((resolve) => {
    const got = []; const ws = new WebSocket(`ws://127.0.0.1:${srv.address().port}/live`);
    ws.onopen = () => send.forEach((m) => ws.send(JSON.stringify(m)));
    ws.onmessage = (m) => { got.push(JSON.parse(m.data)); if (got.at(-1).type === 'answer') ws.close(); };
    ws.onclose = () => resolve(got);
  });
  assert.deepEqual((await talk({ type: 'auth', token: 'x' })).map((x) => x.type), ['error']);
  assert.deepEqual((await talk({ type: 'auth', token: 'secret' }, { type: 'choose', ko: '좋아요' })).map((x) => x.type), ['ready', 'answer']);
});

test('서버: 암호 없이 띄우면 웹 페이지에서 온 호출을 막는다', async (t) => {
  const srv = createServer(make().e).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  const u = `http://127.0.0.1:${srv.address().port}/health`;
  assert.equal((await fetch(u, { headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await fetch(u)).status, 200);
});

test('암호 없이 쓸 때는 이 컴퓨터에서 연 우리 화면만 들어올 수 있다', async () => {
  const { sameLocal } = await import('../local.js');
  const ok = (host, origin) => sameLocal({ headers: { host, ...(origin ? { origin } : {}) } });
  assert.equal(ok('localhost:8787'), true);
  assert.equal(ok('localhost:8787', 'http://localhost:8787'), true);
  assert.equal(ok('localhost:8787', 'https://evil.example'), false);
  assert.equal(ok('localhost:8787', 'http://localhost:3000'), false);
  assert.equal(ok('evil.example:8787', 'http://evil.example:8787'), false);
});

test('추천의 발음을 고르기 전에 알려 주고, 그대로 읽으면 고른 것으로 친다', async () => {
  const { e, memory } = make();
  e.llm.lines = ((f) => async (task, o) => (task === 'english' ? [o.prompt.endsWith('네, 좋아요.') ? "Yeah, I'd love to go." : 'No, maybe some other day.'] : f(task, o)))(e.llm.lines);
  await e.hear({ text: 'Want to come?', lang: 'en' });
  const prons = [];
  await e.suggest({ onPron: (p) => prons.push(p) });
  await sleep(50);
  assert.equal(prons.length, 4);
  assert.deepEqual(Object.keys(prons[0]), ['ko', 'en', 'pron']);
  assert.match(prons[0].pron, /[가-힣]/);
  const other = await e.hear({ text: "Yeah I'd love to go", lang: 'en', speaker: 'other' });
  assert.equal(other.mine, false, '안경이 상대방 목소리라고 하면 번역한다');
  await e.suggest(); await sleep(50);
  const r = await e.hear({ text: 'yeah I would love to go', lang: 'en' });
  assert.equal(r.mine, true);
  assert.equal(r.ko, '네, 좋아요.');
  assert.equal(memory.items.at(-1).kind, 'chosen');
});

test('끝없이 되풀이된 말은 지우고, 진짜 말과 숫자는 그대로 둔다', () => {
  assert.equal(collapseRepeats(`I'm going to go and get me to meet you. ${"I'm like, ".repeat(32)}I`), "I'm going to go and get me to meet you.");
  assert.equal(collapseRepeats(`제가 갈게요. ${'저는, '.repeat(30)}저는`), '제가 갈게요.');
  for (const t of ['No no no, wait.', 'It costs 1000000 won.', 'It was very very very good.', '我有1000000块']) assert.equal(collapseRepeats(t), t);
});

test('목소리를 등록하면 나와 상대방을 구분하고, 애매하면 판단하지 않는다', async () => {
  const me = [1, 0, 0]; const them = [0.1, 1, 0]; const unsure = [0.37, 0.93, 0];
  const v = new Voice();
  assert.equal(v.who(me), '');
  v.enroll(me);
  assert.deepEqual([v.who([0.9, 0.2, 0]), v.who(them), v.who(unsure), v.who(null)], ['self', 'other', '', '']);
  const { e } = make();
  e.voice = v;
  assert.equal((await e.hear({ heard: { text: '같이 가실래요?', lang: 'ko', voice: them } })).mine, false, '한국어라도 상대방 목소리면 상대방 말');
  assert.equal((await e.hear({ heard: { text: 'Sounds good to me', lang: 'en', voice: me }, speaker: 'other' })).mine, true, '외국어라도 내 목소리면 내 말');
});

test('답변 언어를 바꾸면 그 언어로 지시하고 발음도 그 언어로 나온다', async () => {
  const { e, llm } = make();
  e.setReply('ja');
  await e.say({ text: '한국에서 왔어요' });
  assert.match(llm.calls.at(-1).prompt, /Japanese/);
  assert.equal(await speak('私は韓国から来ました。', 'ja'), '와따시와 캉꼬꾸까라 키마시따.');
  assert.equal(await speak('No puedo ir mañana.', 'es'), '노 뿌에도 이르 마냐나.');
  assert.equal(await speak('谢谢', 'zh'), '씨에씨에');
});

test('인식한 글로 유럽어를 가려낸다', () => {
  for (const [t, l] of [['What is the article mainly about?', 'en'], ['Sounds good.', 'en'], ['¿Dónde está el baño?', 'es'], ['Me gusta mucho.', 'es'], ['Je ne sais pas.', 'fr'], ["C'est très bon.", 'fr'], ['Wo ist der Bahnhof?', 'de'], ['Danke schön.', 'de'], ['Как дела?', 'ru']]) assert.equal(guessLang(t), l, t);
});

test('띄어쓰기 규칙은 글자를 하나도 바꿀 수 없다', () => {
  assert.equal(spacingRule('저 는 "네".'), 'root ::= "저" " "? "는" "\\"" " "? "네" "\\"" "."');
});
