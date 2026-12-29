// 실시간 통로 ws://주소/live
//  앱 → 서버: 16kHz 16비트 PCM (이진)
//             { type: 'auth', token, lang, reply } (맨 처음 한 번), { type: 'role', role: 'self'|'other'|'unknown' }, { type: 'lang', lang }, { type: 'reply_lang', lang: 'auto' 또는 언어 }, { type: 'enroll_start' }(내 목소리 등록)
//             { type: 'say_start' | 'say_stop' | 'say_cancel' }, { type: 'choose', ko }, { type: 'text', text } (마이크 대신 글자로 시험)
//  서버 → 앱: ready, speaking, hearing, heard, mine, reply, replies, pron(추천의 영어와 발음), recording, thinking, said, answer, quiet, enrolled, nothing, cancelled, error
import { WebSocketServer } from 'ws';
import { pcm16ToFloat } from './engine/audio.js';
import { LANGS } from './engine/languages.js';
import { sameLocal } from './local.js';

export function attachLive(server, { open, token, okToken }) {
  const wss = new WebSocketServer({ server, path: '/live', maxPayload: 1024 * 1024 });
  wss.on('connection', (ws, req) => {
    const emit = (e) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(e)); };
    let session = null; let role = '';
    const bye = (error) => { emit({ type: 'error', error }); ws.close(1008); };
    ws.on('error', () => {});
    if (!token && !sameLocal(req)) { bye('웹 화면에서 쓰려면 AI_TOKEN 을 설정하세요'); return; }
    const timer = setTimeout(() => { if (!session) bye('접속 확인이 없습니다'); }, 10000);
    ws.on('close', () => clearTimeout(timer));
    ws.on('message', (data, binary) => {
      if (binary) { session?.push(pcm16ToFloat(data), role); return; }
      let m;
      try { m = JSON.parse(data.toString()); } catch { m = null; }
      if (!m || typeof m !== 'object') { bye('형식이 잘못되었습니다'); return; }
      const lang = typeof m.lang === 'string' && Object.hasOwn(LANGS, m.lang) ? m.lang : '';
      const reply = m.reply ?? (m.type === 'reply_lang' ? m.lang : '');
      const out = reply === 'auto' || (typeof reply === 'string' && reply !== 'ko' && Object.hasOwn(LANGS, reply)) ? reply : '';
      if (!session) {
        if (m.type !== 'auth' || (token && !okToken(m.token))) { bye('접속 암호가 다릅니다'); return; }
        session = open(emit, { lang, reply: out });
        emit({ type: 'ready' });
      } else if (m.type === 'role') role = m.role;
      else if (m.type === 'lang') session.lang = lang;
      else if (m.type === 'reply_lang') { if (out) session.engine.setReply(out); } else if (m.type === 'enroll_start') session.enrollStart();
      else if (m.type === 'say_start') session.sayStart();
      else if (m.type === 'say_stop') session.sayStop();
      else if (m.type === 'say_cancel') session.sayCancel();
      else if (m.type === 'text' && typeof m.text === 'string' && m.text.trim()) session.text(m.text.trim().slice(0, 500));
      else if (m.type === 'choose' && typeof m.ko === 'string' && m.ko.trim()) session.choose(m.ko.trim());
    });
  });
}
