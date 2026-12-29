// 국제 발음기호(espeak-ng 출력) → 소리 나는 한글. 스페인어, 프랑스어, 독일어, 러시아어.
import { compose } from './hangul.js';

const VOWEL = { a: 'ㅏ', ɑ: 'ㅏ', ɐ: 'ㅏ', ʌ: 'ㅏ', æ: 'ㅐ', e: 'ㅔ', ɛ: 'ㅔ', i: 'ㅣ', ɪ: 'ㅣ', o: 'ㅗ', ɔ: 'ㅗ', ɵ: 'ㅗ', u: 'ㅜ', ʊ: 'ㅜ', ʉ: 'ㅜ', y: 'ㅟ', ʏ: 'ㅟ', ø: 'ㅚ', œ: 'ㅚ', ə: 'ㅓ', ɜ: 'ㅓ', ɨ: 'ㅢ' };
const SOFT = { p: 'ㅃ', t: 'ㄸ', k: 'ㄲ' }; // 독일어를 뺀 세 언어는 바람 소리 없이 ㅃㄸㄲ 로 난다
const ONSET = {
  p: 'ㅍ', t: 'ㅌ', k: 'ㅋ', b: 'ㅂ', β: 'ㅂ', d: 'ㄷ', ð: 'ㄷ', ɡ: 'ㄱ', g: 'ㄱ', ɣ: 'ㄱ', f: 'ㅍ', v: 'ㅂ', s: 'ㅆ', z: 'ㅈ', ʃ: 'ㅅ', ɕ: 'ㅅ', ʂ: 'ㅅ', ʒ: 'ㅈ', ʑ: 'ㅈ', ʐ: 'ㅈ',
  ts: 'ㅊ', tʃ: 'ㅊ', dʒ: 'ㅈ', x: 'ㅎ', χ: 'ㅎ', h: 'ㅎ', ʁ: 'ㅎ', θ: 'ㅆ', ç: 'ㅎ', ɲ: 'ㄴ', ʎ: 'ㅇ', ʝ: 'ㅇ', l: 'ㄹ', ɭ: 'ㄹ', ɫ: 'ㄹ', r: 'ㄹ', ɾ: 'ㄹ', m: 'ㅁ', n: 'ㄴ', ŋ: 'ㅇ',
};
const CODA = { m: 'ㅁ', n: 'ㄴ', ɲ: 'ㄴ', ŋ: 'ㅇ', l: 'ㄹ', ɭ: 'ㄹ', ɫ: 'ㄹ' };
const Y = { ㅏ: 'ㅑ', ㅐ: 'ㅒ', ㅓ: 'ㅕ', ㅔ: 'ㅖ', ㅗ: 'ㅛ', ㅜ: 'ㅠ' };
const W = { ㅏ: 'ㅘ', ㅐ: 'ㅙ', ㅓ: 'ㅝ', ㅔ: 'ㅞ', ㅣ: 'ㅟ' };
const YOD = new Set(['ʃ', 'ɕ', 'ʂ', 'ç', 'ɲ', 'ʎ', 'ʝ']); // 뒤 모음이 ㅑㅕㅛㅠ 가 되는 소리

function tokens(ipa) {
  const s = ipa.normalize('NFD').replace(/c\u0327/g, 'ç').replace(/[ˈˌː\u200d\u0361ˑ‿.\-]/g, '');
  const out = [];
  for (const c of s) {
    const last = out.at(-1);
    if (c === '\u0303') { if (last) last.nasal = true; } else if (c === 'ʲ') { if (last) last.soft = true; } else if (VOWEL[c]) out.push({ c, vowel: true });
    else if (c === 'j' || c === 'w' || c === 'ɥ') out.push({ c, glide: true });
    else if (last && !last.vowel && ((last.c === 't' && (c === 's' || c === 'ʃ')) || (last.c === 'd' && c === 'ʒ'))) last.c += c;
    else if (ONSET[c]) out.push({ c });
  }
  // 같은 자음이 겹치면 하나로 (kk → k)
  return out.filter((t, i) => t.vowel || t.c !== out[i - 1]?.c);
}

export function ipaWord(ipa, lang) {
  const p = tokens(ipa); const out = [];
  for (let i = 0; i < p.length; i++) {
    let t = p[i]; const syl = out.at(-1);
    if (!t.vowel && !t.glide && !(p[i + 1]?.vowel || (p[i + 1]?.glide && p[i + 2]?.vowel))) { // 받침 또는 홀로 남은 자음
      const after = p[i - 1]?.vowel || (lang === 'de' && 'ɾrʁ'.includes(p[i - 1]?.c) && syl?.v === 'ㅓ'); // gern → 게언
      if (CODA[t.c] && after && !syl.t) syl.t = CODA[t.c];
      else if (lang === 'de' && 'ɾrʁ'.includes(t.c) && after) { if (syl.v !== 'ㅓ') out.push({ l: 'ㅇ', v: 'ㅓ' }); } // wir → 비어
      else if (t.soft && 'td'.includes(t.c)) out.push({ l: t.c === 't' ? 'ㅉ' : 'ㅈ', v: 'ㅣ' });
      else if (t.c === 'ʃ' || t.c === 'ɕ' || t.c === 'ʂ') out.push({ l: 'ㅅ', v: 'ㅟ' });
      else if (t.c === 'tʃ' || t.c === 'dʒ' || t.c === 'ç') out.push({ l: ONSET[t.c], v: 'ㅣ' });
      else if (t.c === 'ʒ') out.push({ l: 'ㅈ', v: 'ㅠ' });
      else if (!'ʎʝŋ'.includes(t.c)) out.push({ l: t.c === 's' ? 'ㅅ' : ONSET[t.c], v: 'ㅡ' });
      continue;
    }
    let l = 'ㅇ'; let y = false; let w = false;
    if (!t.vowel && !t.glide) {
      l = lang !== 'de' && SOFT[t.c] ? SOFT[t.c] : ONSET[t.c];
      y = YOD.has(t.c) || !!t.soft;
      if (t.soft && t.c === 't') { l = 'ㅉ'; y = false; }
      if (t.soft && t.c === 'd') { l = 'ㅈ'; y = false; }
      if ('lɭɫ'.includes(t.c) && syl && !syl.t && p[i - 1]?.vowel) syl.t = 'ㄹ'; // 모음 사이 l 은 ㄹㄹ
      else if ('lɭɫ'.includes(t.c) && syl?.v === 'ㅡ' && !syl.t && !p[i - 1]?.vowel) syl.t = 'ㄹ'; // plus → 쁠뤼
      t = p[++i];
    }
    if (t.glide) {
      if (!p[i + 1]?.vowel) { out.push({ l, v: t.c === 'w' ? 'ㅜ' : 'ㅣ' }); continue; }
      const next = VOWEL[p[i + 1].c];
      if (t.c === 'j') {
        if (l === 'ㅇ' || Y[next] === undefined || y) y = true;
        else { out.push({ l, v: 'ㅣ' }); l = 'ㅇ'; y = next === 'ㅔ' || next === 'ㅗ' ? false : true; } // siento → 씨엔또
      } else if (l === 'ㅇ' || l === 'ㄲ' || l === 'ㅋ' || l === 'ㄱ' || l === 'ㅎ') w = true;
      else { out.push({ l, v: t.c === 'w' ? 'ㅜ' : 'ㅟ' }); l = 'ㅇ'; } // puedo → 뿌에도
      t = p[++i];
    }
    let v = VOWEL[t.c]; let coda;
    if (t.nasal) { v = 'ɔo'.includes(t.c) ? 'ㅗ' : 'ㅏ'; coda = 'ㅇ'; } // 프랑스어 콧소리: demain → 드망
    if (lang === 'fr' && t.c === 'ə') v = 'ㅡ';
    if (lang === 'ru' && t.c === 'ə') v = 'ㅏ';
    if (y && !(l === 'ㄹ' && v === 'ㅔ')) v = l === 'ㅅ' && v === 'ㅣ' ? 'ㅟ' : l === 'ㅅ' && v === 'ㅡ' ? 'ㅠ' : Y[v] || v;
    if (l === 'ㅈ' && v === 'ㅡ' && p[i - 1]?.c === 'ʒ') v = 'ㅠ'; // je → 쥬
    if (w) v = W[v] || v;
    out.push({ l, v, ...(coda ? { t: coda } : {}) });
  }
  return out.map(compose).join('');
}
