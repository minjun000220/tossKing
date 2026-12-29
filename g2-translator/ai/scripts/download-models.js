// 공개 모델을 한 번만 내려받는다. 이후에는 인터넷 없이도 엔진이 돈다.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { SPEAKER, SPEECH, VAD, llmSpec, root, speechModels } from './models.js';

// 큰 파일이라 중간에 끊기면 받은 곳부터 이어받는다. open(헤더) 은 매번 새로 연결한다.
async function download(name, open, dest, { size, digest }) {
  const tmp = `${dest}.part`;
  for (let tries = 1; ; tries++) {
    try { await fetchTo(name, open, tmp, size); break; } catch (e) {
      if (tries >= 8) throw new Error(`${name} 다운로드 실패: ${e.message}. 다시 실행하면 이어받습니다.`);
      console.log(`${name}: 연결이 끊겨 이어받습니다 (${e.message})`);
      await new Promise((r) => setTimeout(r, 2000 * tries));
    }
  }
  const hash = createHash('sha256');
  await pipeline(fs.createReadStream(tmp), hash);
  if (hash.digest('hex') !== digest) { fs.rmSync(tmp); throw new Error(`${name} 파일이 손상되었습니다. 다시 실행하세요.`); }
  fs.renameSync(tmp, dest);
}

async function fetchTo(name, open, tmp, size) {
  let n = fs.existsSync(tmp) ? fs.statSync(tmp).size : 0;
  if (n >= size) return;
  const res = await open(n ? { Range: `bytes=${n}-` } : {});
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const append = res.status === 206;
  if (!append) n = 0;
  let shown = -1;
  const meter = new Transform({
    transform(c, _, cb) {
      n += c.length;
      const pct = Math.floor((n / size) * 100);
      if (pct !== shown) { shown = pct; process.stdout.write(process.stdout.isTTY ? `\r${name} ${pct}% ` : pct % 10 ? '' : `${name} ${pct}%\n`); }
      cb(null, c);
    },
  });
  await pipeline(Readable.fromWeb(res.body), meter, fs.createWriteStream(tmp, { flags: append ? 'a' : 'w' }));
  if (process.stdout.isTTY) console.log();
  if (n < size) throw new Error('다 받기 전에 끊김');
}

fs.mkdirSync(root, { recursive: true });

for (const k of speechModels()) {
  const m = SPEECH[k];
  if (fs.existsSync(path.join(root, m.dir))) continue;
  const tar = `${k}.tar.bz2`;
  await download(m.name, (headers) => fetch(m.url, { headers }), path.join(root, tar), m);
  const r = spawnSync('tar', ['xjf', tar], { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) { fs.rmSync(path.join(root, m.dir), { recursive: true, force: true }); throw new Error('압축을 풀지 못했습니다 (tar, bzip2 필요)'); }
  fs.rmSync(path.join(root, tar));
}

if (!fs.existsSync(path.join(root, VAD.file))) await download('목소리 감지 모델', (headers) => fetch(VAD.url, { headers }), path.join(root, VAD.file), VAD);

if (!fs.existsSync(path.join(root, SPEAKER.file))) await download('목소리 구분 모델', (headers) => fetch(SPEAKER.url, { headers }), path.join(root, SPEAKER.file), SPEAKER);

const llm = llmSpec();
const dest = path.join(root, llm.file);
if (!fs.existsSync(dest)) {
  const repo = 'ai/gemma4';
  await download('언어 모델', async (headers) => {
    const { token } = await (await fetch(`https://auth.docker.io/token?service=registry.docker.io&scope=repository:${repo}:pull`)).json();
    return fetch(`https://registry-1.docker.io/v2/${repo}/blobs/sha256:${llm.digest}`, { headers: { ...headers, Authorization: `Bearer ${token}` } });
  }, dest, llm);
}
console.log(`모델 준비 완료: ${root}`);
