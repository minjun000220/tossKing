import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Memory } from '../engine/memory.js';
import { Scheduler } from '../engine/llm.js';
import { Engine } from '../engine/index.js';
import { decodeAudio } from '../engine/audio.js';
import { createServer } from '../server.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 가짜 언어 모델: 어떤 지시를 받았는지 기록만 한다
function fakeLlm() {
  const calls = [];
  return {
    calls, device: 'test',
    async json(task, o) {
      calls.push({ task, ...o });
      await sleep(1);
      if (o.signal?.aborted) throw o.signal.reason;
      if (task === 'translate') return { ko: o.prompt.split('\n').at(-1) };
      if (task === 'english') return { en: `Water ${calls.length}.` };
      return { replies: ['네, 좋아요.', '아니요, 괜찮아요.', '언제요?', '다음에 해요.'] };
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

test('서버: 암호 없이 띄우면 웹 페이지에서 온 호출을 막는다', async (t) => {
  const srv = createServer(make().e).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  const u = `http://127.0.0.1:${srv.address().port}/health`;
  assert.equal((await fetch(u, { headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await fetch(u)).status, 200);
});
