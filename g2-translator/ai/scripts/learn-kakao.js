// 카카오톡에서 내보낸 대화로 내 말투를 가르친다. node scripts/learn-kakao.js 대화.txt "내 이름"
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { myReplies } from '../engine/kakao.js';
import { Memory } from '../engine/memory.js';
import { describe } from '../engine/style.js';

const [file, name] = process.argv.slice(2);
if (!file || !name) { console.error('사용법: node scripts/learn-kakao.js 대화.txt "내 이름"'); process.exit(1); }
const { replies, names } = myReplies(fs.readFileSync(file, 'utf8'), name);
if (!replies.length) { console.error(`내 말을 찾지 못했습니다. 대화에 있는 이름: ${names.join(', ') || '없음 (형식을 읽지 못함)'}`); process.exit(1); }
const memory = new Memory(process.env.AI_MEMORY || path.join(path.dirname(fileURLToPath(import.meta.url)), '../data/memory.json'));
// 최근 대화일수록 지금 말투에 가까우니 마지막 1000개만 쓴다
const n = memory.learnMany(replies.slice(-1000).map((x) => ({ ...x, kind: 'imported' })));
console.log(`${n}개를 배웠습니다.`);
const s = memory.style();
if (s) console.log(describe(s));
