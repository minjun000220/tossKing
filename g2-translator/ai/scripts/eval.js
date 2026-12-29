// 실제 모델로 품질과 속도를 재는 평가. node scripts/eval.js [translate|talk|speech 폴더]
// speech: 폴더 안의 <언어코드>*.wav 를 모두 인식해 본다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { decodeAudio } from '../engine/audio.js';

process.env.AI_MEMORY = path.join(os.tmpdir(), `g2-eval-${process.pid}.json`); // 진짜 기억은 건드리지 않는다
const { loadEngine } = await import('../server.js');
const mode = process.argv[2] || 'translate';
const e = await loadEngine();
let bad = 0;
const timed = async (label, fn, check) => {
  const t = Date.now(); const r = await fn();
  const ok = !check || check(r);
  if (!ok) bad += 1;
  console.log(`${ok ? '  ' : '✗ '}${((Date.now() - t) / 1000).toFixed(1)}초 ${label} → ${JSON.stringify(r.ko ? { ko: r.ko, en: r.en, pron: r.pron } : r)}`);
  return r;
};

// 번역에 꼭 들어 있어야 하는 핵심 내용
const SET = [
  ['zh', '你周末有空吗？我们想请你一起吃火锅。', /주말.*(훠궈|샤브)/], ['zh', '开放时间早上九点至下午五点。', /(9|아홉).*(5|다섯)/],
  ['es', '¿Me puedes decir cuánto cuesta la habitación con desayuno incluido?', /(조식|아침).*(얼마|가격)/], ['es', 'Perdona, ¿sabes dónde está la parada de autobús?', /버스 정류장.*어디/],
  ['en', "I'm down for whatever, but let's not make it a late night.", /늦/], ['en', "The flight's been pushed back two hours.", /2시간|두 시간/],
  ['ja', 'すみません、この電車は新宿に止まりますか？', /신주쿠/], ['ja', 'お会計は別々でお願いします。', /따로|각자|별도/],
  ['fr', 'On se retrouve devant la gare vers dix-huit heures, ça te va ?', /(6시|18시|여섯|십팔)/], ['fr', "Je ne mange pas de viande.", /고기.*(안|않|못)/],
  ['de', 'Könnten Sie mir bitte den Vertrag bis Freitag zurückschicken?', /금요일.*계약서|계약서.*금요일/], ['de', 'Wie lange bleiben Sie in Berlin?', /베를린.*(얼마나|언제까지)/],
  ['ru', 'Мы опаздываем, давай лучше возьмём такси.', /늦.*택시/], ['ru', 'Вы уже были в Москве?', /모스크바.*(\?|요)/],
];

if (mode === 'translate') {
  for (const [lang, text, must] of SET) { e.reset(); await timed(`${lang} ${text}`, () => e.hear({ text, lang }), (r) => must.test(r.ko)); }
} else if (mode === 'speech') {
  const dir = process.argv[3];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.wav')).sort()) {
    await timed(f, () => e.stt.transcribe(decodeAudio(fs.readFileSync(path.join(dir, f)))), (r) => r.text && f.startsWith(r.lang));
  }
} else {
  const four = (r) => r.length === 4 && new Set(r.map((x) => x.ko)).size === 4;
  await timed('듣기', () => e.hear({ text: 'Would you like to grab dinner with us tomorrow night?', lang: 'en' }));
  const r = await timed('추천', () => e.suggest(), four);
  await timed('고르기(바로)', () => e.choose(r[0].ko), (x) => x.en && x.pron);
  await timed('듣기', () => e.hear({ text: "Great! Is there anything you can't eat?", lang: 'en' }));
  await timed('직접 말하기', () => e.say({ text: '저 땅콩 알레르기 있어서 땅콩만 빼면 다 괜찮습니다' }), (x) => /peanut/i.test(x.en));
  e.reset(); // 새로운 사람과의 대화에서 배운 답이 나오는지
  await timed('듣기(다른 대화)', () => e.hear({ text: "Hi! Is there any food you can't eat?", lang: 'en' }));
  await timed('추천(배운 뒤)', () => e.suggest(), (x) => four(x) && /땅콩/.test(x[0].ko) && !x.some((y) => /(특별히|딱히) 없|다 잘 먹|아무거나/.test(y.ko)));
}
fs.rmSync(process.env.AI_MEMORY, { force: true });
console.log(bad ? `실패 ${bad}개` : '모두 통과');
process.exit(bad ? 1 : 0);
