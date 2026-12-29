// 안경 앱이 부르는 서버. 모든 계산은 이 컴퓨터 안에서 끝난다.
import http from 'node:http';
import path from 'node:path';
import { timingSafeEqual, createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { decodeAudio } from './engine/audio.js';
import { myReplies } from './engine/kakao.js';
import { LANGS } from './engine/languages.js';
import { sameLocal } from './local.js';
import { serveApp } from './static.js';
import { attachLive } from './live-server.js';

const MAX_BODY = 4 * 1024 * 1024; // 16kHz 음성 약 2분
const digest = (s) => createHash('sha256').update(s).digest();

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }

async function body(req) {
  const parts = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > MAX_BODY) throw new HttpError(413, '음성이 너무 깁니다'); parts.push(c); }
  return Buffer.concat(parts);
}

// 음성(audio/wav 또는 16kHz PCM)이나 JSON { text } 둘 다 받는다
async function input(req) {
  const buf = await body(req);
  if ((req.headers['content-type'] || '').includes('json')) {
    try { return JSON.parse(buf.toString() || '{}') ?? {}; } catch { throw new HttpError(400, 'JSON 형식이 잘못되었습니다'); }
  }
  try { return { audio: decodeAudio(buf) }; } catch (e) { throw new HttpError(400, e.message); }
}

export function createServer(engine, { token = '', live } = {}) {
  const okToken = (given) => timingSafeEqual(digest(String(given || '')), digest(token));
  const routes = {
    'GET /health': async () => ({ ok: true, device: engine.llm.device, learned: engine.memory.items.length }),
    'POST /hear': async (req, url, onPart) => {
      const lang = url.searchParams.get('lang') || '';
      if (lang && !Object.hasOwn(LANGS, lang)) throw new HttpError(400, '지원하지 않는 언어입니다');
      return engine.hear({ ...await input(req), lang, onText: onPart });
    },
    'POST /suggest': async (req, url, onPart) => ({ replies: await engine.suggest({ onReply: onPart }) }),
    'POST /choose': async (req) => {
      const { ko } = await input(req);
      if (typeof ko !== 'string' || !ko.trim()) throw new HttpError(400, 'ko 가 필요합니다');
      return engine.choose(ko);
    },
    'POST /say': async (req) => engine.say(await input(req)),
    // 말투를 미리 가르치기: { texts: [내가 한 말...] } 또는 { kakao: 내보낸 대화, name: 내 이름 }
    'POST /learn': async (req) => {
      const { texts, kakao, name } = await input(req);
      let list;
      if (typeof kakao === 'string') {
        const { replies, names } = myReplies(kakao, name);
        if (!replies.length) throw new HttpError(400, `내 말을 찾지 못했습니다. 이름을 확인하세요 (대화에 있는 이름: ${names.join(', ') || '없음'})`);
        list = replies;
      } else if (Array.isArray(texts) && texts.every((t) => typeof t === 'string')) list = texts.map((ko) => ({ ko }));
      else throw new HttpError(400, 'texts 또는 kakao 가 필요합니다');
      return { learned: engine.memory.learnMany(list.map((x) => ({ ...x, kind: 'imported' }))), style: engine.memory.style() };
    },
    'POST /reset': async () => { engine.reset(); return { ok: true }; },
    'GET /memory': async () => ({ style: engine.memory.style(), items: engine.memory.items, voice: !!engine.voice?.ready }),
    'DELETE /voice': async () => { engine.voice?.clear(); return { ok: true }; },
    'DELETE /memory': async (req, url) => {
      const id = url.searchParams.get('id');
      if (id) return { ok: engine.memory.remove(id) };
      if (url.searchParams.get('all') !== '1') throw new HttpError(400, 'id 또는 all=1 이 필요합니다');
      engine.memory.clear();
      return { ok: true };
    },
  };

  const server = http.createServer(async (req, res) => {
    if (serveApp(req, res)) return;
    const write = (data) => {
      if (!res.headersSent) res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
      res.write(`${JSON.stringify(data)}\n`);
    };
    const send = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)); };
    // 토큰이 있을 때만 다른 출처(안경 앱 화면)의 호출을 허용한다
    if (token) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE');
      if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
      const given = (req.headers.authorization || '').replace(/^Bearer /, '');
      if (!okToken(given)) { send(401, { error: '접속 암호가 다릅니다' }); return; }
    } else if (!sameLocal(req)) { send(403, { error: '웹 화면에서 쓰려면 AI_TOKEN 을 설정하세요' }); return; }
    try {
      const url = new URL(req.url, 'http://localhost');
      const route = routes[`${req.method} ${url.pathname}`];
      if (!route) throw new HttpError(404, '없는 주소입니다');
      // stream=1 이면 준비되는 대로 한 줄에 JSON 하나씩 보내고, 마지막 줄에 done: true 와 전체 결과를 담는다
      const onPart = url.searchParams.get('stream') === '1' ? (part) => write(part) : undefined;
      const result = await route(req, url, onPart);
      if (onPart) { write({ ...result, done: true }); res.end(); } else send(200, result);
    } catch (e) {
      if (res.headersSent) { write({ error: e.message === 'superseded' ? 'superseded' : '처리하지 못했습니다' }); res.end(); }
      else if (e.message === 'superseded') send(409, { error: 'superseded' });
      else if (e.status) send(e.status, { error: e.message });
      else { console.error(e); send(500, { error: '처리하지 못했습니다' }); }
    }
  });
  if (live) attachLive(server, { open: live, token, okToken });
  return server;
}

export async function loadEngine() {
  const [{ Engine }, { Llm }, { SttProcess }, { Memory }, { Voice }, { modelPaths }] = await Promise.all([
    import('./engine/index.js'), import('./engine/llm.js'), import('./engine/stt-process.js'), import('./engine/memory.js'), import('./engine/voice.js'), import('./scripts/models.js'),
  ]);
  const here = path.dirname(fileURLToPath(import.meta.url));
  const m = modelPaths();
  const threads = Number(process.env.AI_THREADS) || undefined;
  const llm = await Llm.load(m.llm, { threads, gpu: process.env.AI_GPU === 'off' ? false : 'auto' });
  const memoryFile = process.env.AI_MEMORY || path.join(here, 'data/memory.json');
  const engine = new Engine({ llm, stt: await SttProcess.start(m.whisper, m.vad, m.speaker, threads || 4), memory: new Memory(memoryFile), voice: new Voice(path.join(path.dirname(memoryFile), 'voice.json')) });
  await engine.warmUp();
  return engine;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const token = process.env.AI_TOKEN || '';
  const host = process.env.HOST || (token ? '0.0.0.0' : '127.0.0.1');
  if (!token && !['127.0.0.1', 'localhost', '::1'].includes(host)) {
    console.error('다른 기기에서 접속하게 하려면 AI_TOKEN(접속 암호)을 먼저 설정하세요.');
    process.exit(1);
  }
  const port = Number(process.env.PORT) || 8787;
  console.log('모델을 불러오는 중...');
  const engine = await loadEngine();
  const [{ Live }, { modelPaths }] = await Promise.all([import('./engine/live.js'), import('./scripts/models.js')]);
  const live = (emit, o) => new Live(engine, modelPaths().vad, emit, o);
  createServer(engine, { token, live }).listen(port, host, () => console.log(`자체 AI 준비 완료: http://${host}:${port} (계산 장치: ${engine.llm.device})`));
}
