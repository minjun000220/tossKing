import { Client, type Settings } from './client.ts';
import { Controller, ENROLL, type Gesture, type Screen, type ServerEvent } from './controller.ts';
import { Glasses } from './glasses.ts';
import { LAYOUT, texts } from './layout.ts';
import { Mic } from './mic.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, text: string, cls = '') => { const n = document.createElement(tag); n.textContent = text; n.className = cls; return n; };
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

const params = new URLSearchParams(location.search);
const glasses = await Glasses.open(params.has('token') ? 3000 : 600);
const store = {
  load: async (k: string) => (glasses ? await glasses.load(k) : localStorage.getItem(k)) || '',
  save: (k: string, v: string) => { if (glasses) void glasses.save(k, v); else localStorage.setItem(k, v); },
};

let saved: Partial<Settings> = {};
try { saved = JSON.parse(await store.load('settings') || '{}'); } catch { /* 깨진 설정은 버린다 */ }
const settings: Settings = {
  server: saved.server || import.meta.env.VITE_SERVER || location.origin,
  token: saved.token || '',
  lang: saved.lang || '',
  reply: saved.reply || 'auto',
  show: saved.show || 'pron',
};
// QR 로 열었을 때는 QR 에 담긴 암호와 이 화면을 보내 준 서버를 쓴다
if (params.has('token')) {
  settings.server = location.origin; settings.token = params.get('token')!;
  history.replaceState(null, '', location.pathname);
}
const keep = () => store.save('settings', JSON.stringify(settings));
keep();

const client = new Client(settings, onEvent, (online, problem) => { app.connection(online, problem); draw(); if (online) void loadMemory(); });
const app = new Controller((c) => client.send(c));
app.pronOnly = settings.show === 'pron';

// ---------- 안경 화면 ----------
function drawLens(s: Screen) {
  const parts = texts(s);
  $('lens').replaceChildren(...LAYOUT[s.kind].map((b, i) => {
    const d = el('div', parts[i]);
    d.style.cssText = `left:${(b.x / 576) * 100}%;width:${(b.w / 576) * 100}%;top:${(b.y / 288) * 100}%;height:${(b.h / 288) * 100}%;opacity:${0.2 + b.color * 0.2}`;
    return d;
  }));
}
function draw() {
  const s = app.screen();
  if (glasses) glasses.show(s); else drawLens(s);
  $('state').textContent = app.online ? '연결됨' : (app.problem || 'AI 에 연결하는 중…');
}
function gesture(g: Gesture) {
  if (app.gesture(g)) { if (glasses) void glasses.quit(); }
  draw();
}

function onEvent(e: ServerEvent) {
  app.receive(e);
  if (e.type === 'heard') log(`상대방${e.langName ? ` · ${e.langName}` : ''}`, e.ko, e.text === e.ko ? '' : e.text);
  if (e.type === 'mine' && e.ko) { log('나', e.ko, e.pron ? `${e.text}\n${e.pron}` : ''); void loadMemory(); }
  if (e.type === 'enrolled') void loadMemory().then(() => { if (!e.ok) $('voice').textContent = '너무 짧거나 잘 안 들렸습니다. 조용한 곳에서 한 번 더 읽어 주세요.'; });
  if (e.type === 'cancelled') void loadMemory();
  if (e.type === 'answer') { log('나', e.ko, `${e.en}\n${e.pron}`); void loadMemory(); }
  draw();
}

function log(who: string, main: string, sub: string) {
  $('log').querySelector('.empty')?.remove();
  const li = document.createElement('li');
  li.append(el('span', who, 'who'), el('b', main), ...sub.split('\n').filter(Boolean).map((t) => el('span', t)));
  $('log').prepend(li);
  while ($('log').children.length > 100) $('log').lastElementChild!.remove();
}

// ---------- 학습한 내용 ----------
async function api(path: string, init: RequestInit = {}) {
  const r = await fetch(settings.server.replace(/\/+$/, '') + path, { ...init, headers: { ...(settings.token ? { authorization: `Bearer ${settings.token}` } : {}), ...(init.body ? { 'content-type': 'application/json' } : {}) } });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || '요청에 실패했습니다');
  return data;
}
const LEVEL: Record<string, string> = { formal: '격식체(-습니다)', polite: '해요체', casual: '반말' };
async function loadMemory() {
  try {
    const { style, items, voice } = await api('/memory');
    $('voice').textContent = voice ? '등록됨. 목소리로 나와 상대방을 구분합니다.' : '아직 등록하지 않았습니다. 등록하면 나와 상대방을 목소리로 구분합니다.';
    $('forget').hidden = !voice;
    $('style').textContent = style
      ? `${style.samples}문장을 보고 배운 말투: ${LEVEL[style.level]}, 평균 ${style.length}자${style.openers.length ? `\n자주 쓰는 첫마디: ${style.openers.join(', ')}` : ''}${style.endings.length ? `\n자주 쓰는 끝맺음: ${style.endings.join(', ')}` : ''}`
      : '한국어로 3문장 이상 말하면 말투를 배우기 시작합니다.';
    $('memory').replaceChildren(...items.slice(-30).reverse().map((x: { id: string; ko: string; heard: string }) => {
      const li = document.createElement('li'); const text = el('div', x.ko);
      if (x.heard) text.append(el('small', `"${x.heard}" 라고 들었을 때`));
      const del = el('button', '지우기');
      del.setAttribute('aria-label', `${x.ko} 지우기`);
      del.onclick = async () => { try { await api(`/memory?id=${encodeURIComponent(x.id)}`, { method: 'DELETE' }); } catch (e) { $('style').textContent = message(e); return; } void loadMemory(); };
      li.append(text, del);
      return li;
    }));
  } catch (e) { $('style').textContent = `학습 내용을 불러오지 못했습니다: ${message(e)}`; }
}
$<HTMLFormElement>('kakao').onsubmit = async (ev) => {
  ev.preventDefault();
  const out = $('kakao-result');
  out.textContent = '배우는 중…';
  try {
    const lines = (await $<HTMLInputElement>('kakao-file').files![0].text()).split(/\r?\n/);
    const r = await api('/learn', { method: 'POST', body: JSON.stringify({ kakao: lines.slice(-20000).join('\n'), name: $<HTMLInputElement>('kakao-name').value.trim() }) });
    out.textContent = `${r.learned}개를 배웠습니다.`;
    void loadMemory();
  } catch (e) { out.textContent = message(e); }
};

// ---------- 설정 ----------
$<HTMLSelectElement>('lang').value = settings.lang;
$('lang').onchange = () => { client.setLang($<HTMLSelectElement>('lang').value); keep(); };
$<HTMLSelectElement>('reply').value = settings.reply;
$('reply').onchange = () => { client.setReply($<HTMLSelectElement>('reply').value); keep(); };
$<HTMLSelectElement>('show').value = settings.show;
$('show').onchange = () => { settings.show = $<HTMLSelectElement>('show').value as Settings['show']; app.pronOnly = settings.show === 'pron'; keep(); draw(); };
let micOn = () => true;
$('enroll').onclick = () => {
  if (!app.online || !micOn()) { $('voice').textContent = app.online ? '먼저 마이크를 켜 주세요.' : 'AI 에 연결된 뒤에 눌러 주세요.'; return; }
  $('voice').textContent = `끊지 말고 읽어 주세요: "${ENROLL}"`;
  client.send({ type: 'enroll_start' });
};
$('forget').onclick = async () => { try { await api('/voice', { method: 'DELETE' }); } catch (e) { $('voice').textContent = message(e); return; } void loadMemory(); };
$<HTMLInputElement>('url').value = settings.server;
$<HTMLInputElement>('token').value = settings.token;
$<HTMLFormElement>('server').onsubmit = (ev) => {
  ev.preventDefault();
  settings.server = $<HTMLInputElement>('url').value.trim(); settings.token = $<HTMLInputElement>('token').value.trim();
  keep(); client.connect();
};

if (glasses) {
  glasses.onGesture = gesture;
  glasses.onAudio = (pcm, role) => client.audio(pcm, role);
  glasses.onExit = () => client.close();
  try { await glasses.start(app.screen()); } catch (e) { $('state').textContent = message(e); }
} else {
  // 노트북 시험 환경: 화면 속 안경 + 노트북 마이크 + 키보드가 링 역할
  $('lab').hidden = false;
  const mic = new Mic(); const button = $('mic'); const device = $<HTMLSelectElement>('device');
  let on = false;
  micOn = () => on;
  const start = async () => {
    try {
      await mic.start(device.value, (pcm) => client.audio(pcm));
      on = true;
      button.textContent = '마이크 끄기';
      const chosen = device.value;
      const list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');
      device.replaceChildren(new Option('기본 마이크', ''), ...list.filter((d) => d.deviceId && d.deviceId !== 'default').map((d) => new Option(d.label, d.deviceId)));
      device.value = chosen; device.hidden = list.length < 2;
    } catch (e) {
      mic.stop(); on = false; button.textContent = '마이크 켜기';
      app.notice = e instanceof DOMException && e.name === 'NotAllowedError' ? '브라우저에서 마이크를 허용해 주세요' : '마이크를 열지 못했어요';
      draw();
    }
  };
  button.onclick = () => { if (on) { mic.stop(); on = false; button.textContent = '마이크 켜기'; } else { app.notice = ''; draw(); void start(); } };
  device.onchange = () => { if (on) void start(); };
  const bar = $('meter').firstElementChild as HTMLElement;
  setInterval(() => { bar.style.width = `${Math.min(100, mic.level * 500)}%`; }, 100);
  // 마우스로 누른 버튼에 초점이 남으면 Enter 가 링 대신 그 버튼을 다시 누른다
  $('lab').addEventListener('click', (e) => { if (e.detail) (e.target as HTMLElement).closest('button')?.blur(); });
  document.querySelectorAll<HTMLButtonElement>('[data-g]').forEach((b) => { b.onclick = () => gesture(b.dataset.g as Gesture); });
  const KEYS: Record<string, Gesture> = { ArrowUp: 'up', ArrowDown: 'down', Enter: 'click', Escape: 'double' };
  addEventListener('keydown', (e) => {
    const g = KEYS[e.key];
    if (!g || e.repeat || (e.target as HTMLElement).closest('input, select, summary') || (e.key === 'Enter' && (e.target as HTMLElement).closest('button'))) return;
    e.preventDefault(); gesture(g);
  });
  $<HTMLFormElement>('typed').onsubmit = (ev) => {
    ev.preventDefault();
    const t = $<HTMLInputElement>('text');
    if (t.value.trim()) { client.send({ type: 'text', text: t.value }); t.value = ''; }
  };
}
if (import.meta.env.VITE_SERVER && !settings.token) $<HTMLDetailsElement>('link').open = true; // 설치한 앱은 처음 한 번 암호를 넣어야 한다
client.connect();
draw();
