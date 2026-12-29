// 맥에서 진짜 앱처럼 쓰기: 안경 앱 설치 파일(.ehpk)을 만들고, 맥에 로그인하면 AI 가 저절로 켜지게 한다.
//   node install-app.mjs              설치 (다시 실행하면 새 버전 파일을 만든다)
//   node install-app.mjs --uninstall  자동 실행과 외부 연결 끄기
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { token } from './token.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.join(HERE, 'app'); const DATA = path.join(HERE, 'ai/data');
const PORT = 8787; const LABEL = 'com.g2translator.ai';
const PLIST = path.join(os.homedir(), 'Library/LaunchAgents', `${LABEL}.plist`);
const stop = (m) => { console.error(`\n[멈춤] ${m}`); process.exit(1); };
const run = (cmd, args, o = {}) => { const r = spawnSync(cmd, args, { stdio: 'inherit', ...o }); if (r.status !== 0) stop(`${path.basename(cmd)} ${args[0] ?? ''} 가 실패했습니다. 위의 메시지를 확인하세요.`); return r; };
const quiet = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8' });

if (process.platform !== 'darwin') stop('지금은 맥에서만 됩니다.');
const tailscale = ['tailscale', '/Applications/Tailscale.app/Contents/MacOS/Tailscale'].find((c) => quiet(c, ['version']).status === 0);
const domain = `gui/${os.userInfo().uid}`;

if (process.argv.includes('--uninstall')) {
  quiet('launchctl', ['bootout', `${domain}/${LABEL}`]);
  fs.rmSync(PLIST, { force: true });
  if (tailscale) quiet(tailscale, ['serve', '--https=443', 'off']);
  console.log('자동 실행과 외부 연결을 껐습니다. 배운 말투와 모델은 그대로 남아 있습니다.');
  process.exit(0);
}

// 맥은 로그인 때 저절로 켜지는 프로그램이 이 폴더들을 읽지 못하게 막는다
for (const d of ['Downloads', 'Desktop', 'Documents']) {
  if (HERE.startsWith(path.join(os.homedir(), d) + path.sep)) stop(`프로젝트 폴더를 "${d}" 밖으로 옮겨 주세요. 예: 홈 폴더(${os.homedir()}). 옮긴 곳에서 다시 실행하면 됩니다.`);
}

console.log('\n■ 1단계. 휴대폰과 맥을 잇는 주소 확인');
if (!tailscale) stop('Tailscale 이 없습니다. 맥과 휴대폰에 https://tailscale.com/download 에서 설치하고 같은 계정으로 로그인한 뒤 다시 실행하세요.');
let status = {};
try { status = JSON.parse(quiet(tailscale, ['status', '--json']).stdout); } catch { /* 아래에서 안내한다 */ }
const host = status.Self?.DNSName?.replace(/\.$/, '');
if (status.BackendState !== 'Running' || !host) stop('Tailscale 앱을 열고 로그인한 뒤 다시 실행하세요.');
const server = `https://${host}`;
const serving = quiet(tailscale, ['serve', 'status', '--json']).stdout || '';
if (serving.includes(`${host}:443`) && !serving.includes(`127.0.0.1:${PORT}`)) stop('Tailscale 이 이미 다른 프로그램을 443 번으로 내보내고 있습니다. "tailscale serve status" 를 확인하세요.');
run(tailscale, ['serve', '--bg', String(PORT)]); // 처음이면 여기서 HTTPS 를 켜는 주소를 보여 준다
console.log(`주소: ${server} (내 Tailscale 계정의 기기에서만 열립니다)`);

console.log('\n■ 2단계. AI 준비');
const size = process.argv.slice(2).filter((a) => ['--small', '--normal'].includes(a));
run(process.execPath, ['start.mjs', '--prepare', ...size], { cwd: HERE });

console.log('\n■ 3단계. 맥에 로그인하면 AI 가 저절로 켜지게 하기');
const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const log = path.join(DATA, 'server.log');
fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(path.dirname(PLIST), { recursive: true });
// caffeinate -s: 전원에 꽂혀 있는 동안 맥이 잠들지 않게 한다
fs.writeFileSync(PLIST, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key><array>${['/usr/bin/caffeinate', '-s', process.execPath, path.join(HERE, 'start.mjs'), '--serve', ...size].map((a) => `<string>${xml(a)}</string>`).join('')}</array>
  <key>WorkingDirectory</key><string>${xml(HERE)}</string>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>${xml(`${path.dirname(process.execPath)}:/usr/bin:/bin:/usr/sbin:/sbin`)}</string><key>PORT</key><string>${PORT}</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>StandardOutPath</key><string>${xml(log)}</string>
  <key>StandardErrorPath</key><string>${xml(log)}</string>
</dict></plist>
`);
const password = token();
quiet('launchctl', ['bootout', `${domain}/${LABEL}`]);
await new Promise((r) => setTimeout(r, 2000)); // 켜져 있던 것이 완전히 꺼질 때까지
if (await fetch(`http://127.0.0.1:${PORT}/`).then(() => true, () => false)) stop(`${PORT} 번을 다른 프로그램이 쓰고 있습니다. start.sh 로 켜 둔 창이 있으면 Ctrl+C 로 끄고 다시 실행하세요.`);
run('launchctl', ['bootstrap', domain, PLIST]);
process.stdout.write('AI 를 켜는 중');
let on = false;
for (let i = 0; i < 90 && !on; i++) {
  on = await fetch(`http://127.0.0.1:${PORT}/health`, { headers: { authorization: `Bearer ${password}` } }).then((r) => r.ok, () => false);
  if (!on) { process.stdout.write('.'); await new Promise((r) => setTimeout(r, 2000)); }
}
if (!on) stop(`AI 가 켜지지 않았습니다. 기록을 확인하세요: ${log}`);
console.log(' 켜졌습니다.');

console.log('\n■ 4단계. 안경 앱 설치 파일 만들기');
// 같은 버전은 다시 올릴 수 없어서 만들 때마다 끝자리를 올린다
const counter = path.join(DATA, 'build-number');
const n = (fs.existsSync(counter) ? Number(fs.readFileSync(counter, 'utf8')) : 0) + 1;
const manifest = JSON.parse(fs.readFileSync(path.join(APP, 'app.json'), 'utf8'));
manifest.version = manifest.version.replace(/\d+$/, String(n));
manifest.permissions.find((p) => p.name === 'network').whitelist = [server, server.replace('https', 'wss')];
const out = path.join(HERE, 'g2-translator.ehpk'); const tmp = path.join(DATA, 'app.json');
fs.writeFileSync(tmp, JSON.stringify(manifest, null, 2));
const bin = (name) => path.join(APP, 'node_modules/.bin', name);
run(bin('vite'), ['build', '--outDir', 'dist-app', '--emptyOutDir', '--logLevel', 'warn'], { cwd: APP, env: { ...process.env, VITE_SERVER: server } });
run(bin('evenhub'), ['pack', tmp, 'dist-app', '-o', out, '--sdk-ver', '0.0.16'], { cwd: APP });
fs.writeFileSync(counter, String(n));

console.log(`
다 됐습니다.

설치 파일  ${out} (버전 ${manifest.version})
접속 암호  ${password}

1. https://hub.evenrealities.com 에 Even 앱과 같은 계정으로 로그인해 설치 파일을 올리세요.
2. 휴대폰 Even 앱에서 Me → Apps → Private builds 의 G2 Translator 를 설치하세요.
3. 앱을 열고 "AI 연결 설정" 에 접속 암호를 넣고 저장하세요. 처음 한 번만 하면 됩니다.
`);
