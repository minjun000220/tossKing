// 안경 앱이 부르는 서버. 모든 계산은 이 컴퓨터 안에서 끝난다.
import http from 'node:http';
import path from 'node:path';
import { timingSafeEqual, createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { decodeAudio } from './engine/audio.js';
import { LANGS } from './engine/languages.js';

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

export function createServer(engine, { token = '' } = {}) {
  const routes = {
    'GET /health': async () => ({ ok: true, device: engine.llm.device, learned: engine.memory.items.length }),
    'POST /hear': async (req, url) => {
      const lang = url.searchParams.get('lang') || '';
      if (lang && !Object.hasOwn(LANGS, lang)) throw new HttpError(400, '지원하지 않는 언어입니다');
      return engine.hear({ ...await input(req), lang });
    },
    'POST /suggest': async () => ({ replies: await engine.suggest() }),
    'POST /choose': async (req) => {
      const { ko } = await input(req);
      if (typeof ko !== 'string' || !ko.trim()) throw new HttpError(400, 'ko 가 필요합니다');
      return engine.choose(ko);
    },
    'POST /say': async (req) => engine.say(await input(req)),
    'POST /reset': async () => { engine.reset(); return { ok: true }; },
    'GET /memory': async () => ({ style: engine.memory.style(), items: engine.memory.items }),
    'DELETE /memory': async (req, url) => {
      const id = url.searchParams.get('id');
      if (id) return { ok: engine.memory.remove(id) };
      if (url.searchParams.get('all') !== '1') throw new HttpError(400, 'id 또는 all=1 이 필요합니다');
      engine.memory.clear();
      return { ok: true };
    },
  };

  return http.createServer(async (req, res) => {
    const send = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)); };
    // 토큰이 있을 때만 다른 출처(안경 앱 화면)의 호출을 허용한다
    if (token) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE');
      if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
      const given = (req.headers.authorization || '').replace(/^Bearer /, '');
      if (!timingSafeEqual(digest(given), digest(token))) { send(401, { error: '접속 암호가 다릅니다' }); return; }
    } else if (req.headers.origin) { send(403, { error: '웹 화면에서 쓰려면 AI_TOKEN 을 설정하세요' }); return; }
    try {
      const url = new URL(req.url, 'http://localhost');
      const route = routes[`${req.method} ${url.pathname}`];
      if (!route) throw new HttpError(404, '없는 주소입니다');
      send(200, await route(req, url));
    } catch (e) {
      if (e.message === 'superseded') send(409, { error: 'superseded' });
      else if (e.status) send(e.status, { error: e.message });
      else { console.error(e); send(500, { error: '처리하지 못했습니다' }); }
    }
  });
}

export async function loadEngine() {
  const [{ Engine }, { Llm }, { Stt }, { Memory }, { modelPaths }] = await Promise.all([
    import('./engine/index.js'), import('./engine/llm.js'), import('./engine/stt.js'), import('./engine/memory.js'), import('./scripts/models.js'),
  ]);
  const here = path.dirname(fileURLToPath(import.meta.url));
  const m = modelPaths();
  const threads = Number(process.env.AI_THREADS) || undefined;
  const llm = await Llm.load(m.llm, { threads, gpu: process.env.AI_GPU === 'off' ? false : 'auto' });
  return new Engine({ llm, stt: new Stt(m.whisper, threads || 4), memory: new Memory(process.env.AI_MEMORY || path.join(here, 'data/memory.json')) });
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
  createServer(engine, { token }).listen(port, host, () => console.log(`자체 AI 준비 완료: http://${host}:${port} (계산 장치: ${engine.llm.device})`));
}
