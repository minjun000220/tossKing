// 카카오톡 "대화 내보내기" 텍스트에서 내가 한 말과, 그 직전 상대방 말을 뽑는다
const PC = /^\[(.+?)\] \[(?:오전|오후|AM|PM)? ?\d{1,2}:\d{2}(?: ?[AP]M)?\] (.*)$/;
const MOBILE = /^\d{4}[.년].{4,20}?\d{1,2}:\d{2}(?: ?[AP]M)?, (.+?) : (.*)$/;
const SKIP = /^(사진( \d+장)?|동영상|이모티콘|음성메시지|삭제된 메시지입니다\.?|파일: .*|지도: .*|샵검색: .*|보이스톡.*|페이스톡.*|송금.*)$/;

export function parseKakao(text) {
  const out = [];
  for (const line of String(text).split(/\r?\n/)) {
    const m = line.match(PC) || line.match(MOBILE);
    if (m) out.push({ name: m[1], text: m[2].trim() });
  }
  return out.filter((x) => x.text && !SKIP.test(x.text) && !/https?:\/\//.test(x.text));
}

export function myReplies(text, me) {
  const msgs = parseKakao(text);
  const out = [];
  for (let i = 0; i < msgs.length; i++) {
    if (msgs[i].name !== me) continue;
    const mine = [msgs[i].text];
    let heard = '';
    for (let k = i - 1; k >= 0 && k >= i - 2 && msgs[k].name !== me; k--) heard = `${msgs[k].text} ${heard}`.trim();
    while (msgs[i + 1]?.name === me && mine.join(' ').length + msgs[i + 1].text.length < 50) mine.push(msgs[++i].text);
    const ko = mine.join(' ');
    if (/[가-힣]/.test(ko) && ko.length >= 2 && ko.length <= 80) out.push({ heard: heard.slice(-120), ko });
  }
  return { replies: out, names: [...new Set(msgs.map((x) => x.name))] };
}
