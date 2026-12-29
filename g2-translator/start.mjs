// 노트북에서 한 번에 실행: 필요한 것 설치 → 모델 받기 → AI 켜기 → 브라우저 열기
//   node start.mjs            이 컴퓨터의 브라우저에서 시험
//   node start.mjs --glasses  실제 G2 안경에서 시험 (QR 코드 표시, 같은 와이파이)
//   --serve            화면 없이 AI 만 켜기 (install-app.mjs 가 맥 로그인 때 저절로 실행)
//   --prepare          설치와 모델 받기만 하고 끝내기
//   --small / --normal        언어 모델 크기를 직접 고르기 (안 쓰면 메모리를 보고 정함)
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { token } from './token.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const AI = path.join(HERE, 'ai'); const APP = path.join(HERE, 'app');
const args = new Set(process.argv.slice(2));
const glasses = args.has('--glasses');
const serve = args.has('--serve');
const port = Number(process.env.PORT) || 8787;
const win = process.platform === 'win32';
const stop = (m) => { console.error(`\n[멈춤] ${m}`); process.exit(1); };

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 13)) stop(`Node.js 가 오래되었습니다 (${process.version}). https://nodejs.org 에서 LTS 를 새로 설치하세요.`);

const run = (cwd, command) => { if (spawnSync(command, { cwd, stdio: 'inherit', shell: true, env }).status !== 0) stop(`"${command}" 가 실패했습니다. 위의 메시지를 확인하세요.`); };
const hash = (files) => files.reduce((h, f) => h.update(fs.readFileSync(f)), createHash('sha256')).digest('hex');
// 내용이 바뀌었을 때만 다시 한다
const once = (stamp, key, fn) => { if (fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8') === key) return; fn(); fs.writeFileSync(stamp, key); };

const gb = os.totalmem() / 2 ** 30;
const size = args.has('--small') ? 'small' : args.has('--normal') ? 'normal' : process.env.AI_SIZE || (gb < 15 ? 'small' : 'normal');
const env = { ...process.env, AI_SIZE: size, PORT: String(port) };
console.log(`메모리 ${Math.round(gb)}GB → 언어 모델: ${size === 'small' ? '작은 것 (빠르지만 조금 덜 정확)' : '기본'}`);

console.log('\n[1/4] 프로그램 준비');
for (const d of [AI, APP]) once(path.join(d, 'node_modules/.ready'), hash([path.join(d, 'package-lock.json')]) + process.version, () => run(d, 'npm ci --no-audit --no-fund'));

console.log('\n[2/4] 안경 화면 준비');
const sources = [...fs.readdirSync(path.join(APP, 'src')).sort().map((f) => path.join(APP, 'src', f)), path.join(APP, 'index.html'), path.join(APP, 'vite.config.ts'), path.join(APP, 'package-lock.json')];
once(path.join(APP, 'node_modules/.built'), hash(sources), () => run(APP, 'npm run build'));
if (!fs.existsSync(path.join(APP, 'dist/index.html'))) run(APP, 'npm run build');

console.log('\n[3/4] AI 모델 준비 (처음 한 번만 약 4~6GB 를 받습니다)');
run(AI, 'node scripts/download-models.js');

if (args.has('--prepare')) process.exit(0);

console.log('\n[4/4] AI 켜기');
if (await fetch(`http://127.0.0.1:${port}/`).then(() => true, () => false)) stop(`${port} 번이 이미 쓰이고 있습니다. AI 가 벌써 켜져 있을 수 있습니다 (맥에 앱으로 설치했다면 저절로 켜집니다).`);
let url = `http://localhost:${port}/`;
if (glasses) {
  // 와이파이로 여는 것이라 접속 암호를 만들어 QR 에 담는다
  env.AI_TOKEN = token();
  const nets = Object.entries(os.networkInterfaces()).flatMap(([name, list]) => list.filter((a) => a.family === 'IPv4' && !a.internal).map((a) => ({ name, ip: a.address })));
  const real = nets.filter((n) => !/docker|veth|vEthernet|wsl|vmware|virtualbox|tailscale|utun|bridge/i.test(n.name));
  const ip = process.env.LAN_IP || (real.find((n) => /^192\.168\./.test(n.ip)) ?? real[0] ?? nets[0])?.ip;
  if (!ip) stop('와이파이에 연결되어 있지 않습니다.');
  url = `http://${ip}:${port}/?token=${env.AI_TOKEN}`;
} else if (serve) {
  // 이 컴퓨터 안에서만 열고, 바깥 연결은 Tailscale 이 암호화해서 넘겨준다
  env.AI_TOKEN = token(); env.HOST = '127.0.0.1';
} else { delete env.AI_TOKEN; delete env.HOST; }

const server = spawn(process.execPath, ['server.js'], { cwd: AI, env, stdio: ['inherit', 'pipe', 'inherit'] });
server.stdout.on('data', (d) => {
  process.stdout.write(d);
  if (!String(d).includes('준비 완료')) return;
  if (serve) return;
  if (glasses) {
    run(APP, `npx --no-install evenhub qr --url "${url}"`);
    console.log('\n휴대폰을 같은 와이파이에 연결하고 Even 앱의 Even Hub 화면에서 위 QR 을 찍으세요.\nQR 에는 접속 암호가 들어 있으니 남에게 보내지 마세요.');
  } else {
    console.log(`\n브라우저에서 ${url} 을 엽니다. 끄려면 이 창에서 Ctrl+C 를 누르세요.`);
    if (!args.has('--no-open')) spawn(...(win ? ['cmd', ['/c', 'start', '""', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]]), { stdio: 'ignore', windowsVerbatimArguments: win }).on('error', () => {});
  }
});
server.on('exit', (code) => process.exit(code ?? 0));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => server.kill());
