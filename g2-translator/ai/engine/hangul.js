// 한글 글자 조립과, 안경 글꼴에 없는 글자를 가장 가까운 글자로 바꾸기
const L = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const V = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const T = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
export const compose = ({ l, v, t = ' ' }) => String.fromCharCode(0xac00 + (L.indexOf(l) * 21 + V.indexOf(v)) * 28 + Math.max(0, T.indexOf(t)));

// 안경 글꼴에는 자주 쓰는 한글 2350자(KS X 1001)와 몇 글자만 있다. 없는 글자는 빈칸으로 나온다.
const FONT = new Set('뢔뤈뤤롹쎅뻰쎔띡똠훕퀠쥭쓔퀜웟뚯퀌텰섁');
const euckr = new TextDecoder('euc-kr');
for (let a = 0xb0; a <= 0xc8; a++) for (let b = 0xa1; b <= 0xfe; b++) FONT.add(euckr.decode(Uint8Array.of(a, b)));

const LAX = { ㄲ: 'ㄱ', ㄸ: 'ㄷ', ㅃ: 'ㅂ', ㅆ: 'ㅅ', ㅉ: 'ㅈ' };
const PLAIN = { ㅙ: 'ㅐ', ㅝ: 'ㅓ', ㅞ: 'ㅔ', ㅘ: 'ㅏ', ㅟ: 'ㅣ', ㅒ: 'ㅐ', ㅖ: 'ㅔ', ㅠ: 'ㅜ', ㅑ: 'ㅏ', ㅕ: 'ㅓ', ㅛ: 'ㅗ', ㅢ: 'ㅣ', ㅚ: 'ㅔ' };
const NEAR = { ㅙ: 'ㅞ', ㅒ: 'ㅖ', ㅞ: 'ㅙ' };

export function displayable(text) {
  return text.replace(/[가-힣]/g, (c) => {
    if (FONT.has(c)) return c;
    const n = c.charCodeAt(0) - 0xac00;
    const l = L[Math.floor(n / 588)]; const v = V[Math.floor((n % 588) / 28)]; const t = T[n % 28];
    const tries = [{ l, v: NEAR[v], t }, { l: LAX[l], v, t }, { l, v: PLAIN[v], t }, { l: LAX[l], v: PLAIN[v], t }].filter((x) => x.l && x.v).map(compose);
    return tries.find((x) => FONT.has(x)) ?? (t !== ' ' ? displayable(compose({ l, v })) + displayable(compose({ l: 'ㅇ', v: 'ㅡ', t })) : c);
  });
}
