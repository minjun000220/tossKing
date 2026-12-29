// 이 AI 에 접속할 때 쓰는 암호. 처음 한 번 만들고 계속 쓴다. 휴대폰에서 치기 쉽게 헷갈리는 글자(0 o 1 l i)는 뺀다.
import { randomInt } from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('./ai/data/token', import.meta.url));
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';

export function token() {
  if (!fs.existsSync(FILE)) {
    fs.mkdirSync(fileURLToPath(new URL('./ai/data', import.meta.url)), { recursive: true });
    const part = () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    fs.writeFileSync(FILE, [part(), part(), part(), part()].join('-'), { mode: 0o600 });
  }
  return fs.readFileSync(FILE, 'utf8').trim();
}
