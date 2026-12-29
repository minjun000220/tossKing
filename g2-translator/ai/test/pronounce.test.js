import test from 'node:test';
import assert from 'node:assert/strict';
import { pronounce } from '../engine/pronounce.js';

const same = (cases) => { for (const [en, ko] of cases) assert.equal(pronounce(en), ko, en); };

test('표준 표기가 아니라 이어지는 소리로 적는다', () => same([
  ['What are you doing?', '와러유 두잉?'],
  ['Did you eat dinner yet?', '디쥬 잇 디널 옛?'],
  ['Pick it up.', '피키럽.'],
  ['Not at all.', '나래럴.'],
  ['Can I get a cup of water, please?', '캐나이 게러 커퍼브 워럴, 플리즈?'],
  ['Let me think about it.', '레미 띵커바우릿.'],
  ["Sorry, I didn't catch that.", '싸뤼, 아이 디든 캐치 댓.'],
  ["I can't make it.", '아이 캔트 메이킷.'],
  ['I just got here.', '아이 저스 갓 히얼.'],
]));

test('going to 는 동사 앞에서만 거너', () => same([
  ["I'm going to call you later.", '아임 거너 컬 유 레이럴.'],
  ["I'm going to the airport.", '아임 고잉 터 디 에얼폴트.'],
]));

test('숫자, 시각, 돈, 약자, 사전에 없는 이름', () => {
  assert.match(pronounce("It's $20."), /트웨니 달럴즈/);
  assert.match(pronounce('At 3:30.'), /쓰뤼 떨리/);
  assert.match(pronounce('the KTX'), /케이티엑스/);
  assert.equal(pronounce('Minjun'), '민쥰');
});

test('어떤 입력에도 한글과 구두점만 나온다', () => {
  for (const s of ['', '...', 'constructor toString __proto__', "rock 'n' roll", 'café naïve', 'xyzzy qwrt', '1,234,567.89% 21st 010-1234-5678', "o'clock dogs' it’s", 'a']) {
    assert.match(pronounce(s), /^[가-힣 .,!?]*$/, `${s} → ${pronounce(s)}`);
  }
});
