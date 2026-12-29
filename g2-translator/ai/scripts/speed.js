// 이 기기에서 실시간 번역이 될 만큼 빠른지 잰다. node scripts/speed.js
import espeak from 'espeak-ng';
import os from 'node:os';
import { decodeAudio } from '../engine/audio.js';
import { loadEngine } from '../server.js';

const text = 'Would you like to have dinner with me tomorrow night?';
const e = await espeak({ arguments: ['-w', 'out.wav', '-s', '150', '-v', 'en-us', text], print() {}, printErr() {} });
const audio = decodeAudio(Buffer.from(e.FS.readFile('out.wav')));

console.log('모델을 불러오는 중... (1~2분 걸릴 수 있습니다)');
const t0 = Date.now();
const ai = await loadEngine();
const sec = (t) => (t / 1000).toFixed(1);
console.log(`불러오기 ${sec(Date.now() - t0)}초`);
let list4 = Infinity;
const hear = []; const move = []; const reply = [];
for (let i = 0; i < 3; i++) { // 처음에는 느리므로 마지막 두 번으로 판단한다
  ai.reset();
  let t = Date.now();
  const heard = await ai.listen(audio, 'en'); hear.push(Date.now() - t);
  t = Date.now();
  const r = await ai.hear({ heard: { ...heard, text, lang: 'en' }, speaker: 'other' }); move.push(Date.now() - t);
  t = Date.now();
  list4 = Infinity;
  let n = 0; let done; const all = new Promise((ok) => { done = ok; });
  const list = await ai.suggest({ onPron: () => { n += 1; if (n === list4) done(); } }).then((x) => { list4 = x.length; if (n >= list4) done(); return x; });
  await all; reply.push(Date.now() - t);
  if (!i) console.log(`인식: ${heard.text}\n번역: ${r.ko}\n추천: ${list.map((x) => x.ko).join(' / ')}`);
}
const last = (a) => (a[1] + a[2]) / 2;
const show = (last(hear) + last(move)) / 1000;
console.log(`\n==== 결과 (이 부분을 보내 주세요) ====
기기: ${os.cpus()[0]?.model || os.arch()} · 코어 ${os.cpus().length} · 메모리 ${Math.round(os.totalmem() / 2 ** 30)}GB · 스레드 ${process.env.AI_THREADS || '자동'}
음성 인식 ${sec(last(hear))}초 · 번역 ${sec(last(move))}초 · 추천 4개와 발음 ${sec(last(reply))}초
판단: ${show < 3 ? '실시간으로 쓸 만합니다' : show < 6 ? '쓸 수 있지만 번역이 조금 늦게 따라옵니다' : '실시간으로 쓰기에는 느립니다'}`);
process.exit(0);
