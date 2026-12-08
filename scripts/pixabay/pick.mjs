// node pick.mjs  (picks.json: {"장면번호": 후보번호}) → 사진 저장 + server/content/part2-photos.js
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const REPO = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const cand = JSON.parse(fs.readFileSync('candidates.json'));
const picks = JSON.parse(fs.readFileSync('picks.json'));
const dir = `${REPO}/client/public/photos/p2`; fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync('large', { recursive: true });
const map = {};
for (const [i, k] of Object.entries(picks)) {
  const h = cand[i].hits[k];
  const raw = `large/${i}_${h.id}.jpg`;
  if (!fs.existsSync(raw)) fs.writeFileSync(raw, Buffer.from(await (await fetch(h.large)).arrayBuffer()));
  const file = `${String(i).padStart(2, '0')}.jpg`;
  execFileSync('convert', [raw, '-resize', '1200x750^', '-gravity', 'center', '-extent', '1200x750', '-strip', '-quality', '80', `${dir}/${file}`]);
  map[i] = { file, user: h.user, page: h.page };
}
fs.writeFileSync(`${REPO}/server/content/part2-photos.js`,
  `// Part 2 실제 사진 (Pixabay Content License). 장면 번호(easy → medium → hard) → { file, user, page }\nexport default ${JSON.stringify(map, null, 1)};\n`);
console.log('saved', Object.keys(map).length);
