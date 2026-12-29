// AI 튜터: 모델이 도구를 부르면 실행해서 결과를 돌려주고, 최종 답이 나올 때까지 반복한다.
// 답변은 한 줄에 JSON 하나(NDJSON)로 흘려보낸다: {type:'text'|'tool'|'done'|'error', ...}
import { aiEnabled, chatCompletions } from './ai.js';
import { strategies, PARTS } from './content/index.js';

const MAX_STEPS = 5; // 도구 호출 반복 상한 (마지막 단계는 반드시 글로 답한다)
const HISTORY = 30; // 모델에 보내는 최근 메시지 수
const HISTORY_CHARS = 24000;
const MAX_INPUT = 4000;
const TIMEOUT = 50000; // Vercel 함수 제한(60초)보다 짧게
const DAILY = Number(process.env.CHAT_DAILY_LIMIT) || 100;
const MODES = ['tutor', 'talk'];

const COMMON = `You are the AI tutor inside TossKing, a TOEIC Speaking practice app for Korean learners.
The test has 11 questions: Part 1 read a text aloud (Q1-2), Part 2 describe a picture (Q3-4), Part 3 respond to questions (Q5-7), Part 4 respond using provided information (Q8-10), Part 5 express an opinion (Q11). Score: 0-200.
- You cannot hear the user. Messages may come from speech recognition, so never judge pronunciation from the text.
- Use tools to look up the user's own records instead of guessing. Never invent scores or records. If a tool returns nothing, say there is no record yet.
- Only add a weak word when the user asks for it.
- Be honest when unsure. Predicted scores in this app are estimates, not official scores.`;

const PROMPTS = {
  tutor: `${COMMON}
Mode: Q&A tutor. Reply in Korean (English for example sentences) unless the user asks otherwise. Lead with the answer and keep it short. When correcting an answer, show the corrected version and explain only the most important fixes. Simple Markdown (bold, lists) is fine; no tables.`,
  talk: `${COMMON}
Mode: English conversation practice. Reply in natural spoken English, 1-3 short sentences, then ask one follow-up question. Match the user's level. No Markdown or emoji in the English part, because it is read aloud.
If the user's last message had a grammar or wording mistake worth fixing, add a final separate line starting with "💡 " giving the better sentence and a brief reason in Korean. Otherwise leave that line out. Ignore punctuation and capitalization.`,
};

const fn = (name, description, properties = {}, required = []) => ({
  type: 'function',
  function: { name, description, parameters: { type: 'object', properties, required } },
});
const TOOLS = [
  fn('get_my_progress', "Get the user's own practice records: predicted score, average per part, mock test results, recent attempts, and frequently misread words."),
  fn('get_weak_words', "Get the user's saved weak-word list."),
  fn('add_weak_word', "Save an English word to the user's weak-word list. Only when the user asks.",
    { word: { type: 'string', description: 'One English word or short phrase' } }, ['word']),
  fn('get_strategy', "Get the app's strategy tips and answer template for one part of the test.",
    { part: { type: 'integer', minimum: 1, maximum: 5 } }, ['part']),
];

// 도구는 항상 로그인한 본인의 자료만 다룬다 (사용자 id 는 모델이 정할 수 없다)
async function runTool(name, args, { db, user, progressOf }) {
  if (name === 'get_my_progress') {
    const p = await progressOf(db, user.id);
    const row = ({ kind, part, title, score, est, created_at }) => ({ kind, part, title, score, est, created_at });
    return {
      predictedScore: p.estimate, averageByPart: p.partAvg, practice: p.practice, bestMock: p.bestMock,
      mocks: p.mocks.slice(0, 5).map(row), recent: p.recent.slice(0, 8).map(row),
      frequentlyMisread: p.topMistakes.slice(0, 10), activeDays: p.activeDays,
      note: 'Part averages are out of 3 for parts 1-4 and out of 5 for part 5.',
    };
  }
  if (name === 'get_weak_words') {
    return { words: await db.all('SELECT word, note FROM tk_weak_words WHERE student_id = ? ORDER BY id DESC LIMIT 100', user.id) };
  }
  if (name === 'add_weak_word') {
    const word = String(args.word || '').trim().slice(0, 60);
    if (!/^[a-z][a-z' -]*$/i.test(word)) return { error: 'Not a valid English word.' };
    if (await db.get('SELECT id FROM tk_weak_words WHERE student_id = ? AND lower(word) = lower(?)', user.id, word)) return { ok: true, alreadySaved: true };
    await db.run('INSERT INTO tk_weak_words (student_id, word, note, added_by) VALUES (?, ?, ?, ?)', user.id, word, 'AI 튜터에서 추가', user.id);
    return { ok: true, added: word };
  }
  if (name === 'get_strategy') {
    const s = strategies[args.part];
    return s ? { part: PARTS[args.part], ...s } : { error: 'part must be 1-5' };
  }
  return { error: `Unknown tool: ${name}` };
}

class AiError extends Error {}

// 모델 한 번 호출. 글자는 onText 로 바로 넘기고, 끝나면 { text, calls } 를 돌려준다.
async function callModel(body, signal, onText) {
  const res = await chatCompletions({ ...body, stream: true }, signal);
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    const err = new AiError(`AI ${res.status}: ${detail}`);
    err.status = res.status;
    throw err;
  }
  // 스트리밍을 지원하지 않는 중계 서버는 답을 JSON 한 덩어리로 준다
  if ((res.headers.get('content-type') || '').includes('application/json')) {
    const m = (await res.json()).choices?.[0]?.message;
    if (!m) throw new AiError('AI 응답 형식이 올바르지 않습니다.');
    if (m.content) onText(m.content);
    return { text: m.content || '', calls: m.tool_calls || [] };
  }
  let text = '';
  const calls = [];
  const line = (l) => {
    if (!l.startsWith('data:')) return;
    const raw = l.slice(5).trim();
    if (!raw || raw === '[DONE]') return;
    const data = JSON.parse(raw);
    if (data.error) throw new AiError(`AI 스트림 오류: ${data.error.message || ''}`);
    const d = data.choices?.[0]?.delta;
    if (d?.content) { text += d.content; onText(d.content); }
    for (const t of d?.tool_calls || []) {
      const c = (calls[t.index ?? 0] ||= { id: '', type: 'function', function: { name: '', arguments: '' } });
      if (t.id) c.id = t.id;
      if (t.function?.name) c.function.name = t.function.name;
      if (t.function?.arguments) c.function.arguments += t.function.arguments;
    }
  };
  const dec = new TextDecoder();
  let buf = '';
  for await (const chunk of res.body) {
    buf += dec.decode(chunk, { stream: true });
    const lines = buf.split(/\r?\n/);
    buf = lines.pop();
    lines.forEach(line);
  }
  line(buf);
  return { text, calls: calls.filter(Boolean) };
}

async function runAgent({ mode, history, ctx, signal, onText, onTool }) {
  const messages = [{ role: 'system', content: PROMPTS[mode] }, ...history];
  let useTools = true;
  for (let step = 1; step <= MAX_STEPS; step++) {
    const tools = () => (useTools ? { tools: TOOLS, tool_choice: step === MAX_STEPS ? 'none' : 'auto' } : {});
    let out;
    try {
      out = await callModel({ messages, ...tools() }, signal, onText);
    } catch (e) {
      // 도구를 모르는 중계 서버면 도구 없이 한 번 더
      if (step !== 1 || ![400, 422].includes(e.status)) throw e;
      console.error('AI 튜터: 도구 없이 다시 시도합니다.', e.message);
      useTools = false;
      out = await callModel({ messages }, signal, onText);
    }
    if (!out.calls.length || !useTools || step === MAX_STEPS) return;
    if (out.text) onText('\n\n'); // 도구 앞의 말과 뒤의 답이 붙지 않게
    messages.push({ role: 'assistant', content: out.text || null, tool_calls: out.calls });
    for (const c of out.calls) {
      signal.throwIfAborted();
      onTool(c.function.name);
      let result;
      try {
        result = await runTool(c.function.name, JSON.parse(c.function.arguments || '{}') || {}, ctx);
      } catch (e) {
        console.error('AI 튜터 도구 오류:', c.function.name, e.message);
        result = { error: 'Tool failed.' };
      }
      messages.push({ role: 'tool', tool_call_id: c.id, content: JSON.stringify(result) });
    }
  }
}

// 최근 대화만, 글자 수 한도 안에서. 사용자 말부터 시작하게 한다.
function trimHistory(rows) {
  const out = [];
  let size = 0;
  for (const m of rows) { // 최신순
    size += m.content.length;
    if (out.length && size > HISTORY_CHARS) break;
    out.unshift({ role: m.role, content: m.content });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}

const today = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10); // 한국 날짜

export function chatRoutes(routes, { auth, HttpError, progressOf }) {
  const own = async (req) => {
    const chat = await req.db.get('SELECT * FROM tk_chats WHERE id = ? AND user_id = ?', Number.parseInt(req.params.id, 10) || 0, req.user.id);
    if (!chat) throw new HttpError(404, '대화를 찾을 수 없습니다.');
    return chat;
  };

  routes.get('/chats', auth, async (req, res) => {
    res.json({
      chats: await req.db.all(
        `SELECT id, mode, title, created_at FROM tk_chats WHERE user_id = ?
         ORDER BY (SELECT MAX(m.id) FROM tk_chat_messages m WHERE m.chat_id = tk_chats.id) DESC LIMIT 100`, req.user.id),
    });
  });

  routes.get('/chats/:id', auth, async (req, res) => {
    const chat = await own(req);
    const messages = await req.db.all('SELECT id, role, content FROM tk_chat_messages WHERE chat_id = ? ORDER BY id', chat.id);
    res.json({ chat: { id: chat.id, mode: chat.mode, title: chat.title }, messages });
  });

  routes.delete('/chats/:id', auth, async (req, res) => {
    const chat = await own(req);
    await req.db.run('DELETE FROM tk_chat_messages WHERE chat_id = ?', chat.id);
    await req.db.run('DELETE FROM tk_chats WHERE id = ?', chat.id);
    res.json({ ok: true });
  });

  // 메시지 보내기. id 가 'new' 면 새 대화를 만든다. 답이 나온 뒤에만 저장해서 실패한 말이 기록에 남지 않는다.
  routes.post('/chats/:id/messages', auth, async (req, res) => {
    if (!aiEnabled()) throw new HttpError(503, 'AI 설정이 없어 AI 튜터를 쓸 수 없습니다.');
    const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
    if (!content) throw new HttpError(400, '메시지를 입력하세요.');
    if (content.length > MAX_INPUT) throw new HttpError(400, `메시지는 ${MAX_INPUT}자까지 보낼 수 있습니다.`);
    let chat = req.params.id === 'new' ? null : await own(req);
    const mode = chat ? chat.mode : MODES.includes(req.body.mode) ? req.body.mode : 'tutor';

    const { n } = await req.db.get(
      `INSERT INTO tk_chat_usage (user_id, day, n) VALUES (?, ?, 1)
       ON CONFLICT (user_id, day) DO UPDATE SET n = tk_chat_usage.n + 1 RETURNING n`, req.user.id, today());
    if (n > DAILY) throw new HttpError(429, `오늘 사용량(${DAILY}개)을 모두 썼어요. 내일 다시 이용해 주세요.`);

    const past = chat
      ? await req.db.all('SELECT role, content FROM tk_chat_messages WHERE chat_id = ? ORDER BY id DESC LIMIT ?', chat.id, HISTORY)
      : [];
    const history = trimHistory([{ role: 'user', content }, ...past]);

    res.set({ 'Content-Type': 'application/x-ndjson; charset=utf-8', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    const send = (o) => { if (!res.writableEnded && !res.destroyed) res.write(`${JSON.stringify(o)}\n`); };

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(new Error('timeout')), TIMEOUT);
    let stopped = false; // 사용자가 멈춤을 누르거나 창을 닫음
    res.on('close', () => { if (!res.writableEnded) { stopped = true; ctrl.abort(); } });

    let text = '';
    let failed = null;
    try {
      await runAgent({
        mode, history, signal: ctrl.signal,
        ctx: { db: req.db, user: req.user, progressOf },
        onText: (t) => { text += t; send({ type: 'text', text: t }); },
        onTool: (name) => send({ type: 'tool', name }),
      });
      if (!text.trim()) failed = '답변을 받지 못했어요. 다시 보내 주세요.';
    } catch (e) {
      if (!stopped) {
        console.error('AI 튜터 오류:', e.message);
        failed = ctrl.signal.aborted ? '답변이 너무 오래 걸려 멈췄어요. 다시 보내 주세요.'
          : e.status === 429 ? 'AI 사용량이 많아요. 잠시 후 다시 보내 주세요.' : 'AI 응답에 실패했어요. 잠시 후 다시 보내 주세요.';
      }
    } finally {
      clearTimeout(timer);
    }

    try {
      // 사용자가 멈춘 답은 받은 데까지 저장한다
      if (!failed && text.trim()) {
        await req.db.tx(async (q) => {
          chat ||= await q.get('INSERT INTO tk_chats (user_id, mode, title) VALUES (?, ?, ?) RETURNING *', req.user.id, mode, content.replace(/\s+/g, ' ').slice(0, 60));
          await q.run("INSERT INTO tk_chat_messages (chat_id, role, content) VALUES (?, 'user', ?)", chat.id, content);
          await q.run("INSERT INTO tk_chat_messages (chat_id, role, content) VALUES (?, 'assistant', ?)", chat.id, text.trim());
        });
      }
    } catch (e) {
      console.error('AI 튜터 저장 실패:', e);
      failed = '대화를 저장하지 못했어요.';
    }
    send(failed ? { type: 'error', error: failed } : { type: 'done', chatId: chat?.id, left: Math.max(0, DAILY - n) });
    res.end();
  });
}
