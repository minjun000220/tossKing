// node search.mjs  → candidates.json + sheets/sheetNN.jpg (후보 미리보기)
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const KEY = process.env.PIXABAY_KEY; if (!KEY) { console.error('PIXABAY_KEY 없음'); process.exit(1); }
const qs = fs.readFileSync(new URL('./queries.txt', import.meta.url), 'utf8').trim().split('\n');
const only = process.argv[2] ? process.argv[2].split(',').map(Number) : qs.map((_, i) => i);
const out = fs.existsSync('candidates.json') ? JSON.parse(fs.readFileSync('candidates.json')) : {};
fs.mkdirSync('thumbs', { recursive: true }); fs.mkdirSync('sheets', { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const i of only) {
  const q = process.argv[3] && only.length === 1 ? process.argv[3] : qs[i];
  const url = `https://pixabay.com/api/?key=${KEY}&q=${encodeURIComponent(q)}&image_type=photo&orientation=horizontal&safesearch=true&per_page=12&min_width=1000`;
  const r = await fetch(url); if (!r.ok) { console.error(i, r.status, await r.text()); await sleep(2000); continue; }
  const hits = (await r.json()).hits.map((h) => ({ id: h.id, page: h.pageURL, user: h.user, tags: h.tags, web: h.webformatURL, large: h.largeImageURL }));
  out[i] = { q, hits };
  const files = [];
  for (const [k, h] of hits.entries()) {
    const f = `thumbs/${i}_${k}.jpg`;
    if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(await (await fetch(h.web)).arrayBuffer()));
    files.push(f);
  }
  if (files.length) execFileSync('montage', [...files.flatMap((f, k) => ['-label', String(k), f]), '-tile', '4x', '-geometry', '320x200+4+4', '-pointsize', '22', `sheets/s${String(i).padStart(2, '0')}.jpg`]);
  console.log(i, q, hits.length);
  fs.writeFileSync('candidates.json', JSON.stringify(out, null, 1));
  await sleep(700);
}
