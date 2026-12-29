import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { streamChat } from '../lib/chatStream.js';
import { startCapture, releaseMic, speak, stopSpeaking, ttsSupported, voiceOK } from '../lib/speech.js';
import Markdown from '../components/Markdown.jsx';
import { useAuth } from '../App.jsx';

const MODES = {
  tutor: {
    name: '질문하기', icon: '💬', desc: '시험 전략, 문법, 답안 첨삭을 물어보세요.',
    starters: ['내 기록을 보고 가장 약한 파트를 알려줘', 'Part 5 답변 틀을 쉽게 설명해줘', '이 문장 고쳐줘: I am agree with this opinion.'],
  },
  talk: {
    name: '영어 회화', icon: '🎙️', desc: '영어로 말하거나 쓰면 대화하면서 틀린 표현을 고쳐 줘요.',
    starters: ["Let's talk about my weekend.", 'Ask me a question about my job.', 'Pretend you are a hotel clerk. I want to check in.'],
  },
};
const TOOL_LABEL = {
  get_my_progress: '내 학습 기록 확인', get_weak_words: '약점 단어 확인', add_weak_word: '약점 단어 추가', get_strategy: '파트별 전략 확인',
};
const spoken = (t) => t.split('\n').filter((l) => !l.trim().startsWith('💡')).join(' ').trim(); // 한국어 교정 줄은 읽지 않는다

export default function Chat() {
  const { config } = useAuth();
  const [chats, setChats] = useState([]);
  const [chatId, setChatId] = useState(null);
  const [mode, setMode] = useState('tutor');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [mic, setMic] = useState('off'); // off | starting | on | working
  const [error, setError] = useState('');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const ctrl = useRef(null);
  const capture = useRef(null);
  const alive = useRef(true);
  const seq = useRef(0); // 늦게 도착한 대화 불러오기 결과를 버리기 위한 번호
  const list = useRef(null);
  const stick = useRef(true);
  const box = useRef(null);

  const loadChats = () => api.get('/api/chats').then((d) => alive.current && setChats(d.chats)).catch(() => {});
  useEffect(() => {
    alive.current = true;
    loadChats();
    return () => {
      alive.current = false;
      ctrl.current?.abort();
      capture.current?.stop();
      stopSpeaking();
      releaseMic();
    };
  }, []);

  // 맨 아래를 보고 있을 때만 새 글을 따라 내려간다
  useEffect(() => {
    if (stick.current && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages, busy]);
  useEffect(() => {
    const el = box.current;
    if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight + 2, 160)}px`; }
  }, [input]);

  const locked = busy || mic !== 'off';
  const reset = (m) => {
    seq.current++;
    stopSpeaking(); setChatId(null); setMode(m); setMessages([]); setError('');
  };
  const open = async (id) => {
    if (locked || !id) return;
    const n = ++seq.current;
    stopSpeaking(); setError('');
    try {
      const d = await api.get(`/api/chats/${id}`);
      if (!alive.current || n !== seq.current) return;
      stick.current = true;
      setChatId(d.chat.id); setMode(d.chat.mode); setMessages(d.messages);
    } catch (e) { setError(e.message); }
  };
  const remove = async () => {
    if (!confirm('이 대화를 삭제할까요?')) return;
    try { await api.del(`/api/chats/${chatId}`); reset(mode); loadChats(); } catch (e) { setError(e.message); }
  };

  const send = async (raw) => {
    const content = raw.trim();
    if (!content || busy) return;
    seq.current++;
    stopSpeaking();
    const before = messages;
    setError(''); setInput(''); setBusy(true);
    stick.current = true;
    let text = '';
    const tools = [];
    const show = () => alive.current && setMessages([...before, { role: 'user', content }, { role: 'assistant', content: text, tools: [...tools] }]);
    show();
    const c = new AbortController();
    ctrl.current = c;
    try {
      const done = await streamChat({
        chatId, mode, content, signal: c.signal,
        onEvent: (e) => {
          if (e.type === 'text') text += e.text;
          if (e.type === 'tool' && !tools.includes(e.name)) tools.push(e.name);
          show();
        },
      });
      if (!alive.current) return;
      setChatId(done.chatId);
      loadChats();
      if (mode === 'talk' && autoSpeak) speak(spoken(text));
    } catch (e) {
      if (!alive.current) return;
      if (c.signal.aborted && text.trim()) {
        // 멈춘 답은 서버가 받은 데까지 저장한다. 새 대화였다면 방금 만들어진 대화를 이어서 쓴다.
        await new Promise((r) => setTimeout(r, 400));
        const d = await api.get('/api/chats').catch(() => null);
        if (d && alive.current) {
          setChats(d.chats);
          if (!chatId && d.chats[0]?.title === content.replace(/\s+/g, ' ').slice(0, 60)) setChatId(d.chats[0].id);
        }
      } else {
        setMessages(before);
        setInput(content); // 다시 보낼 수 있게 되돌린다
        if (!c.signal.aborted) setError(e.message);
      }
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const toggleMic = async () => {
    setError('');
    if (mic === 'on') {
      setMic('working');
      const cap = capture.current;
      capture.current = null;
      const r = await cap.stop().catch((e) => ({ error: e.message }));
      if (r.audioUrl) URL.revokeObjectURL(r.audioUrl);
      releaseMic();
      if (!alive.current) return;
      setMic('off');
      if (r.transcript) setInput(r.transcript); // 잘못 받아 적은 곳을 고친 뒤 보낼 수 있게
      else setError(r.error || '말소리를 듣지 못했어요. 마이크 권한을 확인하고 다시 말해 주세요.');
      return;
    }
    stopSpeaking();
    setMic('starting');
    try {
      const cap = await startCapture();
      if (!alive.current) { cap.stop(); releaseMic(); return; }
      cap.onUpdate = (t) => alive.current && setInput(t);
      capture.current = cap;
      setMic('on');
    } catch {
      if (!alive.current) return;
      setMic('off');
      setError('마이크를 열 수 없어요. 브라우저의 마이크 권한을 확인해 주세요.');
    }
  };

  const onKey = (e) => {
    // 한글 조합 중 Enter 는 보내기가 아니다
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!locked) send(input); }
  };

  const m = MODES[mode];
  return (
    <div className="page narrow chat-page">
      <div className="row chat-head">
        {Object.entries(MODES).map(([k, v]) => (
          <button key={k} className={`btn sm ${k === mode ? 'primary' : 'ghost'}`} aria-pressed={k === mode} disabled={locked} onClick={() => k !== mode && reset(k)}>{v.icon} {v.name}</button>
        ))}
        <select className="grow" aria-label="지난 대화" value={chatId || ''} disabled={locked} onChange={(e) => (e.target.value ? open(e.target.value) : reset(mode))}>
          <option value="">새 대화</option>
          {chats.map((c) => <option key={c.id} value={c.id}>{MODES[c.mode]?.icon} {c.title}</option>)}
        </select>
        {chatId && <button className="btn ghost sm" disabled={locked} onClick={() => reset(mode)}>+ 새 대화</button>}
        {chatId && <button className="btn ghost danger sm" disabled={locked} onClick={remove}>삭제</button>}
      </div>

      <div className="card chat-list" ref={list} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>
        {!messages.length && (
          <div className="chat-empty">
            <h2>{m.icon} {m.name}</h2>
            <p className="muted">{m.desc}</p>
            {config.aiGrading
              ? m.starters.map((s) => <button key={s} className="btn soft" disabled={locked} onClick={() => send(s)}>{s}</button>)
              : <div className="lock-note">아직 AI가 연결되지 않았어요. 관리자가 서버에 AI 설정을 넣으면 사용할 수 있어요.</div>}
          </div>
        )}
        {messages.map((x, i) => (
          <div key={i} className={`msg ${x.role}`}>
            {x.tools?.length > 0 && <div className="msg-tools">🔎 {x.tools.map((t) => TOOL_LABEL[t] || t).join(' · ')}</div>}
            {x.role === 'user' ? x.content : x.content.trim() ? <Markdown text={x.content} /> : <span className="muted">생각하는 중…</span>}
            {x.role === 'assistant' && mode === 'talk' && ttsSupported && x.content && !(busy && i === messages.length - 1) && (
              <button className="btn ghost sm" onClick={() => speak(spoken(x.content))}>🔊 듣기</button>
            )}
          </div>
        ))}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      <form className="chat-form" onSubmit={(e) => { e.preventDefault(); if (!locked) send(input); }}>
        {mode === 'talk' && voiceOK && (
          <button type="button" className={`btn ${mic === 'on' ? 'primary' : 'soft'}`} disabled={busy || !config.aiGrading || mic === 'starting' || mic === 'working'} onClick={toggleMic}>
            {{ off: '🎙️ 말하기', starting: '준비 중…', on: '■ 말 끝내기', working: '받아쓰는 중…' }[mic]}
          </button>
        )}
        <textarea ref={box} rows={1} maxLength={4000} aria-label="메시지" value={input} readOnly={mic !== 'off'} disabled={!config.aiGrading}
          placeholder={mode === 'talk' ? 'Say or type something in English' : '무엇이든 물어보세요'} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey} />
        {busy
          ? <button type="button" className="btn ghost" onClick={() => ctrl.current?.abort()}>■ 멈춤</button>
          : <button className="btn primary" disabled={locked || !input.trim() || !config.aiGrading}>보내기</button>}
      </form>
      <div className="row small muted chat-foot">
        {mode === 'talk' && ttsSupported && (
          <label className="chat-auto"><input type="checkbox" checked={autoSpeak} onChange={(e) => { setAutoSpeak(e.target.checked); if (!e.target.checked) stopSpeaking(); }} /> 답변 자동으로 읽기</label>
        )}
        <span>AI 답변은 틀릴 수 있어요.</span>
      </div>
    </div>
  );
}
