// 공개 모델을 한 번만 내려받는다. 이후에는 인터넷 없이도 엔진이 돈다.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { VAD, WHISPER, llmSpec, root } from './models.js';

async function download(name, res, dest, { size, digest }) {
  if (!res.ok) throw new Error(`${name} 다운로드 실패: HTTP ${res.status}`);
  const hash = createHash('sha256'); let n = 0; let shown = -1;
  const meter = new Transform({
    transform(c, _, cb) {
      hash.update(c); n += c.length;
      const pct = Math.floor((n / size) * 20) * 5;
      if (pct !== shown) { shown = pct; console.log(`${name} ${pct}%`); }
      cb(null, c);
    },
  });
  const tmp = `${dest}.part`;
  await pipeline(Readable.fromWeb(res.body), meter, fs.createWriteStream(tmp));
  if (hash.digest('hex') !== digest) { fs.rmSync(tmp); throw new Error(`${name} 파일이 손상되었습니다. 다시 실행하세요.`); }
  fs.renameSync(tmp, dest);
}

fs.mkdirSync(root, { recursive: true });

if (!fs.existsSync(path.join(root, WHISPER.dir))) {
  const tar = path.join(root, 'whisper.tar.bz2');
  await download('음성 인식 모델', await fetch(WHISPER.url), tar, WHISPER);
  const r = spawnSync('tar', ['xjf', 'whisper.tar.bz2'], { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) { fs.rmSync(path.join(root, WHISPER.dir), { recursive: true, force: true }); throw new Error('압축을 풀지 못했습니다 (tar, bzip2 필요)'); }
  fs.rmSync(tar);
}

if (!fs.existsSync(path.join(root, VAD.file))) await download('목소리 감지 모델', await fetch(VAD.url), path.join(root, VAD.file), VAD);

const llm = llmSpec();
const dest = path.join(root, llm.file);
if (!fs.existsSync(dest)) {
  const repo = 'ai/gemma4';
  const { token } = await (await fetch(`https://auth.docker.io/token?service=registry.docker.io&scope=repository:${repo}:pull`)).json();
  await download('언어 모델', await fetch(`https://registry-1.docker.io/v2/${repo}/blobs/sha256:${llm.digest}`, { headers: { Authorization: `Bearer ${token}` } }), dest, llm);
}
console.log(`모델 준비 완료: ${root}`);
