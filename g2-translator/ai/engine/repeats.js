// 소리가 불분명하면 Whisper 가 같은 말("I'm like, I'm like, ...")을 끝없이 적는다.
// 진짜로 그만큼 말한 것이 아니므로, 네 번 넘게 이어지면 지우고 그 앞의 말만 남긴다.
function dropLoops(text) {
  const spaced = text.split(/(?<=\s)/); // 띄어쓰기가 없는 중국어·일본어는 글자 단위로 본다
  const words = spaced.length > 8 ? spaced : [...text];
  const key = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
  const k = words.map(key);
  for (let i = 0; i < k.length; i++) {
    for (let n = 1; n <= 12 && i + n * 4 < k.length; n++) {
      if (!/\p{L}/u.test(k.slice(i, i + n).join(''))) continue; // 1000000 같은 숫자는 되풀이가 아니다
      let same = 0;
      while (i + n + same < k.length && k[i + same] === k[i + n + same]) same += 1;
      if (same < n * 4) continue; // 다섯 번 이상 이어져야 되풀이로 본다
      let end = i + n + same;
      if (end === k.length - 1 && k[i + (end - i) % n].startsWith(k[end])) end += 1; // 끝에서 잘린 조각
      const head = words.slice(0, i).join(''); const rest = dropLoops(words.slice(end).join(''));
      return (head + (head.trim() ? '' : words.slice(i, i + n).join('')) + rest).trim().replace(/[,，、]$/, '');
    }
  }
  return text;
}

// Whisper 가 가끔 같은 문장을 되풀이해 적는 것을 한 번으로 줄인다
export function collapseRepeats(input) {
  const text = dropLoops(input);
  const parts = text.match(/[^.!?。？！]+[.!?。？！]*\s*/g) || [];
  const key = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const out = [];
  for (const p of parts) {
    const k = key(p); const prev = out.length ? key(out.at(-1)) : '';
    // 짧은 말("네. 네.")은 진짜로 두 번 말했을 수 있으니 둔다. 끝이 잘린 되풀이도 지운다.
    if (prev && k.length >= 6 && prev.startsWith(k)) continue;
    out.push(p);
  }
  return out.join('').trim();
}
