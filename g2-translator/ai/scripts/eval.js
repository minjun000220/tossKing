// 실제 모델로 품질과 속도를 재는 평가. node scripts/eval.js [translate|talk|suggest|persona|speech 폴더]
// speech: 폴더 안의 <언어코드>*.wav 를 모두 인식해 본다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { decodeAudio } from '../engine/audio.js';
import { speechLevel } from '../engine/style.js';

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
    await timed(f, () => e.stt.transcribe(decodeAudio(fs.readFileSync(path.join(dir, f)))).then(({ voice, ...r }) => r), (r) => r.text && f.startsWith(r.lang));
  }
} else if (mode === 'suggest') {
  const LINES = process.argv[3] ? [process.argv.slice(3).join(' ')] : ['Do you have any allergies?', 'So, what do you do for a living?', 'Your total is $32.50. Would you like a bag?', "I'm so sorry, but we're fully booked tonight.", 'How long are you staying in the US?', 'My dog passed away last week.', 'Could you help me move this table?', 'What do you think about our new proposal?',
    'Would you like to grab dinner with us tomorrow night?', 'Is this seat taken?'];
  for (const text of LINES) {
    e.reset();
    await e.hear({ text, lang: 'en' });
    const t = Date.now(); let first;
    await timed(text, async () => (await e.suggest({ onReply: () => { first ??= Date.now() - t; } })).map((x) => x.ko), (x) => new Set(x).size === 4 && x.every((k) => k.length <= 45));
    console.log(`     첫 번째 답은 ${(first / 1000).toFixed(1)}초`);
  }
} else if (mode === 'persona') {
  // 말투가 다른 세 사람에게 같은 질문을 했을 때 추천이 각자 말투로 나오는지
  const PEOPLE = {
    formal: ['네, 알겠습니다.', '확인 후 말씀드리겠습니다.', '그 부분은 조금 어렵습니다.', '감사합니다. 검토해 보겠습니다.', '혹시 일정이 어떻게 되십니까?'],
    casual: ['아 진짜? 완전 좋아', '난 좀 힘들 것 같아 ㅋㅋ', '아 오케이 언제 볼까?', '배고파 밥 먹자', '오 대박 ㅋㅋ'],
    polite: ['아 네네 좋아요!', '저는 좀 힘들 것 같아요 ㅠㅠ', '오 진짜요? 신기하네요!', '혹시 몇 시쯤 괜찮으세요?', '네네 그렇게 할게요!'],
  };
  let hit = 0; let all = 0;
  for (const [level, texts] of Object.entries(PEOPLE)) {
    e.memory.clear();
    e.memory.learnMany(texts.map((ko) => ({ ko, kind: 'imported' })));
    for (const text of ['Would you like to come hiking with us this Sunday?', 'What kind of music are you into?']) {
      e.reset();
      await e.hear({ text, lang: 'en' });
      const r = await e.suggest();
      const n = r.filter((x) => speechLevel(x.ko) === level).length;
      hit += n; all += r.length;
      console.log(`${level} ${n}/${r.length} ${text} → ${r.map((x) => x.ko).join(' / ')}`);
    }
  }
  console.log(`말투 일치 ${hit}/${all}`);
  if (hit / all < 0.85) bad += 1;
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
