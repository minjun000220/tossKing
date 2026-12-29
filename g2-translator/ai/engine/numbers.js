const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ' ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const ORD = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };

function int(n) {
  if (n < 20) return [ONES[n]];
  if (n < 100) return [TENS[Math.floor(n / 10)], ...(n % 10 ? [ONES[n % 10]] : [])];
  if (n < 1000) return [ONES[Math.floor(n / 100)], 'hundred', ...(n % 100 ? int(n % 100) : [])];
  for (const [v, name] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) {
    if (n >= v) return [...int(Math.floor(n / v)), name, ...(n % v ? int(n % v) : [])];
  }
  return [];
}

export function numberToWords(tok) {
  const [, dollar, whole, frac, pct, ord] = tok.match(/^(\$?)([\d,]+)(?:\.(\d+))?(%?)(st|nd|rd|th)?$/) || [];
  const digits = (whole || '').replace(/,/g, '');
  if (!digits) return [];
  const n = Number(digits);
  // 전화번호처럼 0 으로 시작하거나 아주 긴 수는 한 자리씩
  if ((digits.length > 1 && digits[0] === '0') || digits.length > 12) return [...digits].map((d) => ONES[d]);
  // 1100~2099 네 자리는 연도처럼 두 자리씩
  let out = !dollar && !frac && !pct && !whole.includes(',') && n >= 1100 && n < 2100 && n % 100 >= 10 && !(n >= 2000 && n < 2010)
    ? [...int(Math.floor(n / 100)), ...int(n % 100)] : int(n);
  if (dollar) {
    out = [...out, n === 1 ? 'dollar' : 'dollars'];
    if (frac && Number(frac)) out.push(...int(Number(frac.padEnd(2, '0').slice(0, 2))));
  } else if (frac) out = [...out, 'point', ...[...frac].map((d) => ONES[d])];
  if (pct) out.push('percent');
  if (ord) {
    const l = out.pop();
    out.push(ORD[l] || (l.endsWith('y') ? `${l.slice(0, -1)}ieth` : `${l}th`));
  }
  return out;
}
