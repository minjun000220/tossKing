// 어떤 언어든 "소리 나는 그대로" 한글로 적는다. 영어는 pronounce.js 의 전용 규칙을 쓴다.
import { createRequire } from 'node:module';
import path from 'node:path';
import { compose, displayable } from './hangul.js';
import { ipaWord } from './ipa.js';
import { pronounce } from './pronounce.js';

const VOICE = { es: 'es-419', fr: 'fr-fr', de: 'de', ru: 'ru' };
const PUNCT = /[，。、！？；：…,.!?;:¿¡«»"“”„()]+/;
const MARK = { '，': ',', '、': ',', '。': '.', '！': '!', '？': '?', '；': ',', '：': ',', '…': '…', ';': ',', ':': ',' };

export async function speak(text, lang = 'en') {
  const src = numbers(String(text || '').normalize('NFC').trim(), lang);
  if (!src) return '';
  if (lang === 'en') return displayable(pronounce(src));
  // 구두점은 그대로 두고 그 사이 말만 소리로 바꾼다
  const parts = src.split(new RegExp(`(${PUNCT.source})`)).filter((x) => x.trim());
  const says = parts.filter((x) => !PUNCT.test(x)).map((x) => x.trim());
  const sounds = lang === 'zh' ? await Promise.all(says.map(chinese)) : lang === 'ja' ? await Promise.all(says.map(japanese)) : await european(says, lang);
  let out = '';
  for (const x of parts) {
    if (!PUNCT.test(x)) out += `${out ? ' ' : ''}${sounds.shift()}`;
    else out += [...x].filter((c) => !'¿¡«»"“”„()'.includes(c)).map((c) => MARK[c] || c).join('');
  }
  return displayable(out);
}

// 중국어·일본어 읽기 사전은 숫자를 못 읽으므로 한자로 바꾼다: 25 → 二十五
function numbers(text, lang) {
  const s = text.replace(/(\d),(?=\d{3})/g, '$1');
  if (lang === 'en') return text;
  if (lang !== 'zh' && lang !== 'ja') return s.replace(/(\d):(\d)/g, '$1 $2');
  const clock = lang === 'ja' ? ['時', '分'] : ['点', '分'];
  return s.replace(/(\d{1,2}):(\d{2})/g, (_, h, m) => `${+h}${clock[0]}${+m ? `${+m}${clock[1]}` : ''}`).replace(/\d+/g, (d) => hanzi(+d, lang))
    .replace(lang === 'zh' ? /(?<![十百千万])二(?=[点个位块])/g : /$^/, '两');
}
function hanzi(n, lang) {
  if (n >= 1e12) return String(n);
  const D = '零一二三四五六七八九';
  const big = [[1e8, '億'], [1e4, '万']].find(([v]) => n >= v);
  if (big) return hanzi(Math.floor(n / big[0]), lang) + (lang === 'zh' && big[1] === '億' ? '亿' : big[1]) + (n % big[0] ? hanzi(n % big[0], lang) : '');
  if (n < 10) return D[n];
  let out = ''; let gap = false;
  for (const [v, u] of [[1000, '千'], [100, '百'], [10, '十'], [1, '']]) {
    const d = Math.floor(n / v) % 10;
    if (!d) { gap = !!out; continue; }
    if (gap && lang === 'zh') out += '零';
    gap = false;
    out += (d === 1 && u && (lang === 'ja' || (u === '十' && !out)) ? '' : D[d]) + u;
  }
  return out;
}

// ---------- 유럽어 ----------
let espeak;
async function european(says, lang) {
  if (!says.length) return [];
  espeak ??= (await import('espeak-ng')).default;
  const one = async (t) => {
    const e = await espeak({ arguments: ['--phonout', 'out', '-q', '--ipa=3', '-v', VOICE[lang], `${t.replace(/^[^\p{L}\p{N}]+/u, '')}`], print() {}, printErr() {} });
    return e.FS.readFile('out', { encoding: 'utf8' }).replace(/\([a-z-]+\)/g, '').trim();
  };
  const out = [];
  for (const t of says) out.push(link(await one(t), lang).split(/\s+/).map((w) => ipaWord(w, lang)).filter(Boolean).join(' '));
  return out;
}

// 프랑스어는 앞말의 끝 자음이 뒷말로 넘어간다: vous avez → 부자베
function link(ipa, lang) {
  return lang === 'fr' ? ipa.replace(/([zntlkʁdvsfmpb])-?\s+(?=[ˈˌ]?[aɑeɛiɪoɔuyøœə])/g, '$1') : ipa;
}

// ---------- 중국어 ----------
const INITIAL = { zh: 'ㅈ', ch: 'ㅊ', sh: 'ㅅ', b: 'ㅃ', p: 'ㅍ', m: 'ㅁ', f: 'ㅍ', d: 'ㄸ', t: 'ㅌ', n: 'ㄴ', l: 'ㄹ', g: 'ㄲ', k: 'ㅋ', h: 'ㅎ', j: 'ㅈ', q: 'ㅊ', x: 'ㅆ', r: 'ㄹ', z: 'ㅉ', c: 'ㅊ', s: 'ㅆ' };
const FINAL = {
  a: 'ㅏ', o: 'ㅗ', e: 'ㅓ', i: 'ㅣ', u: 'ㅜ', ü: 'ㅟ', ai: 'ㅏ이', ei: 'ㅔ이', ao: 'ㅏ오', ou: 'ㅓ우', an: 'ㅏㄴ', en: 'ㅓㄴ', ang: 'ㅏㅇ', eng: 'ㅓㅇ', ong: 'ㅗㅇ', er: 'ㅓㄹ',
  ia: 'ㅣ아', ie: 'ㅣ에', iao: 'ㅑ오', iu: 'ㅣ우', ian: 'ㅣ엔', in: 'ㅣㄴ', iang: 'ㅣ앙', ing: 'ㅣㅇ', iong: 'ㅣ옹',
  ua: 'ㅘ', uo: 'ㅜ어', uai: 'ㅘ이', ui: 'ㅞ이', uan: 'ㅘㄴ', un: 'ㅜㄴ', uang: 'ㅘㅇ', üe: 'ㅟ에', üan: 'ㅟ앤', ün: 'ㅟㄴ',
};
const WHOLE = {
  yi: '이', wu: '우', yu: '위', ya: '야', yo: '요', ye: '예', yao: '야오', you: '요우', yan: '옌', yin: '인', yang: '양', ying: '잉', yong: '용', wa: '와', wo: '워', wai: '와이', wei: '웨이', wan: '완', wen: '원', wang: '왕', weng: '웡',
  yue: '위에', yuan: '위앤', yun: '윈', bo: '뽀어', po: '포어', mo: '모어', fo: '포어',
};
function syllable(py) {
  if (WHOLE[py]) return WHOLE[py];
  const m = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])?(.+)$/.exec(py);
  let f = m?.[2].replace('v', 'ü'); const ini = m?.[1];
  if (ini && 'jqx'.includes(ini) && f.startsWith('u')) f = f.replace('u', 'ü');
  if (!FINAL[f]) return py;
  const [v, x = '', ...rest] = FINAL[f];
  const vowel = f === 'i' && ['zh', 'ch', 'sh', 'r', 'z', 'c', 's'].includes(ini) ? 'ㅡ' : v; // shi → 스
  const coda = 'ㄴㅇㄹ'.includes(x) && x ? x : ' ';
  return compose({ l: ini ? INITIAL[ini] : 'ㅇ', v: vowel, t: coda }) + (coda === ' ' ? x : '') + rest.join('');
}
let pinyin;
async function chinese(text) {
  pinyin ??= (await import('pinyin-pro')).pinyin;
  // 문장 전체로 읽어야 여러 음을 가진 글자가 맞는다
  const sounds = pinyin(text, { type: 'all', toneType: 'none' });
  const breaks = new Set(); let at = 0;
  for (const { segment } of new Intl.Segmenter('zh', { granularity: 'word' }).segment(text)) { breaks.add(at); at += [...segment].length; }
  let out = '';
  sounds.forEach((s, i) => {
    if (breaks.has(i)) out += ' ';
    out += s.isZh ? syllable(s.pinyin) : /[A-Za-z]/.test(s.origin) ? pronounce(s.origin) : s.origin;
  });
  return out.replace(/\s+/g, ' ').trim();
}

// ---------- 일본어 ----------
const KANA = {
  ア: '아', イ: '이', ウ: '우', エ: '에', オ: '오', カ: '카', キ: '키', ク: '쿠', ケ: '케', コ: '코', ガ: '가', ギ: '기', グ: '구', ゲ: '게', ゴ: '고', サ: '사', シ: '시', ス: '스', セ: '세', ソ: '소', ザ: '자', ジ: '지', ズ: '즈', ゼ: '제', ゾ: '조',
  タ: '타', チ: '치', ツ: '츠', テ: '테', ト: '토', ダ: '다', ヂ: '지', ヅ: '즈', デ: '데', ド: '도', ナ: '나', ニ: '니', ヌ: '누', ネ: '네', ノ: '노', ハ: '하', ヒ: '히', フ: '후', ヘ: '헤', ホ: '호', バ: '바', ビ: '비', ブ: '부', ベ: '베', ボ: '보', パ: '파', ピ: '피', プ: '푸', ペ: '페', ポ: '포',
  マ: '마', ミ: '미', ム: '무', メ: '메', モ: '모', ヤ: '야', ユ: '유', ヨ: '요', ラ: '라', リ: '리', ル: '루', レ: '레', ロ: '로', ワ: '와', ヲ: '오', ヴ: '부',
  キャ: '캬', キュ: '큐', キョ: '쿄', ギャ: '갸', ギュ: '규', ギョ: '교', シャ: '샤', シュ: '슈', ショ: '쇼', シェ: '셰', ジャ: '자', ジュ: '주', ジョ: '조', ジェ: '제', チャ: '차', チュ: '추', チョ: '초', チェ: '체', ニャ: '냐', ニュ: '뉴', ニョ: '뇨', ヒャ: '햐', ヒュ: '휴', ヒョ: '효', ビャ: '뱌', ビュ: '뷰', ビョ: '뵤', ピャ: '퍄', ピュ: '퓨', ピョ: '표', ミャ: '먀', ミュ: '뮤', ミョ: '묘', リャ: '랴', リュ: '류', リョ: '료',
  ファ: '파', フィ: '피', フェ: '페', フォ: '포', ティ: '티', ディ: '디', ウィ: '위', ウェ: '웨', ウォ: '워', トゥ: '투', ドゥ: '두',
};
const TENSE = { ㅋ: 'ㄲ', ㅌ: 'ㄸ', ㅊ: 'ㅉ', ㅍ: 'ㅃ' };
const LIST = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'; const VOWELS = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const LONG = { ㅏ: 'ㅏ', ㅑ: 'ㅏ', ㅣ: 'ㅣ', ㅟ: 'ㅣ', ㅜ: 'ㅜ', ㅠ: 'ㅜ', ㅡ: 'ㅡ', ㅔ: 'ㅔ', ㅖ: 'ㅔ', ㅗ: 'ㅗ', ㅛ: 'ㅗ' };
export function kana(word) {
  const s = word.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60)); const out = [];
  for (let i = 0; i < s.length; i++) {
    const last = out.at(-1);
    if (s[i] === 'ー') { if (last) out.push({ l: 'ㅇ', v: LONG[last.v] || last.v }); continue; }
    if (s[i] === 'ッ') { if (last) last.t = 'ㅅ'; continue; }
    if (s[i] === 'ン') { // 뒤 소리에 따라 ㅁ/ㅇ/ㄴ
      const n = s[i + 1] || '';
      const t = /[バビブベボパピプペポマミムメモ]/.test(n) ? 'ㅁ' : /[カキクケコガギグゲゴ]/.test(n) ? 'ㅇ' : 'ㄴ';
      if (last && !last.t) last.t = t; else out.push({ l: 'ㅇ', v: 'ㅡ', t });
      continue;
    }
    const two = KANA[s.slice(i, i + 2)]; const h = two || KANA[s[i]];
    if (two) i += 1;
    if (!h) continue;
    for (const c of h) {
      const n = c.charCodeAt(0) - 0xac00; const l = LIST[Math.floor(n / 588)];
      out.push({ l: out.length ? TENSE[l] || l : l, v: VOWELS[Math.floor((n % 588) / 28)] }); // 말 가운데 k,t 는 ㄲ,ㄸ 로 난다: 와따시
    }
  }
  return out.map(compose).join('');
}
let tokenizer;
async function japanese(text) {
  tokenizer ??= (async () => {
    const require = createRequire(import.meta.url);
    const { default: kuromoji } = await import('@sglkc/kuromoji');
    const dicPath = path.join(path.dirname(require.resolve('@sglkc/kuromoji/package.json')), 'dict');
    return new Promise((res, rej) => kuromoji.builder({ dicPath }).build((e, t) => (e ? rej(e) : res(t))));
  })();
  const words = [];
  for (const t of (await tokenizer).tokenize(text.replace(/何時/g, 'なんじ').replace(/何人/g, 'なんにん').replace(/四時/g, 'よじ').replace(/七時/g, 'しちじ').replace(/九時/g, 'くじ')
    .replace(/(?<!十)一人/g, 'ひとり').replace(/(?<!十)二人/g, 'ふたり'))) {
    const sound = /^[A-Za-z]+$/.test(t.surface_form) ? null : t.pronunciation || t.surface_form;
    const joins = words.length && (['助詞', '助動詞'].includes(t.pos) || ['接尾', '非自立'].includes(t.pos_detail_1));
    if (sound === null) words.push(`\0${t.surface_form}`);
    else if (joins && !words.at(-1).startsWith('\0')) words[words.length - 1] += sound;
    else if (t.surface_form.trim()) words.push(sound);
  }
  return words.map((w) => (w.startsWith('\0') ? pronounce(w.slice(1)) : /^\d+$/.test(w) ? w : kana(w))).join(' ');
}
