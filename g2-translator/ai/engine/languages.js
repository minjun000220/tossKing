// 지원 언어. name 은 언어 모델 지시문에, ko 는 화면 표시에 쓴다.
export const LANGS = {
  zh: { name: 'Chinese', ko: '중국어' },
  es: { name: 'Spanish', ko: '스페인어' },
  en: { name: 'English', ko: '영어' },
  ja: { name: 'Japanese', ko: '일본어' },
  fr: { name: 'French', ko: '프랑스어' },
  de: { name: 'German', ko: '독일어' },
  ru: { name: 'Russian', ko: '러시아어' },
  ko: { name: 'Korean', ko: '한국어' },
};

// 인식한 글이 어느 유럽어인지. 글자와 자주 쓰는 낱말로 가린다.
const WORDS = {
  en: 'the a an is are was were do does did you i my your what where when how who to of in on at it and that this have has can could would we they not me for with be so just there i\'m it\'s don\'t yes no okay thanks thank please hello hi good sounds sure right really',
  es: 'el la los las un una es son está están qué que dónde cuándo cómo cuánto de en y a por para con mi tu su no sí me te se lo le gusta gracias hola bueno muy pero usted hay quiero puedo puede perdona perdón vale claro',
  fr: 'le la les un une des est sont je tu il elle nous vous on que quoi où quand comment de du en et à pour avec mon ma votre ne pas se ça c\'est j\'ai merci bonjour oui non très mais voudrais au aux dans d\'accord',
  de: 'der die das den dem ein eine einen ist sind ich du er sie wir ihr es was wo wann wie wer zu von in auf und mit mein ihr nicht kein ja nein danke bitte haben habe hat können kann sehr aber für guten gut mir mich am um',
};
const SETS = Object.fromEntries(Object.entries(WORDS).map(([l, w]) => [l, new Set(w.split(' '))]));
export function guessLang(text) {
  const t = text.toLowerCase().replace(/’/g, "'");
  if (/[а-яё]/.test(t)) return 'ru';
  const score = { en: 0, es: 0, fr: 0, de: 0 };
  for (const w of t.match(/[\p{L}']+/gu) || []) {
    for (const l in SETS) if (SETS[l].has(w) || (l === 'fr' && /^[cdjlmnstq]'|^qu'/.test(w))) score[l] += 1;
  }
  for (const [l, re] of [['es', /[ñ¿¡áíóú]/g], ['fr', /[çèêëîïôœàù]/g], ['de', /[äöüß]/g]]) score[l] += (t.match(re) || []).length * 1.5;
  const [best] = Object.entries(score).sort((a, b) => b[1] - a[1]);
  return best[1] ? best[0] : 'en';
}
