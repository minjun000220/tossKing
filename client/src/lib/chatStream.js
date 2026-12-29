// AI 튜터에게 메시지를 보내고, 한 줄에 하나씩 오는 이벤트를 onEvent 로 넘긴다.
export async function streamChat({ chatId, mode, content, signal, onEvent }) {
  const res = await fetch(`/api/chats/${chatId || 'new'}/messages`, {
    method: 'POST', signal, credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, content }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `요청 실패 (${res.status})`);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let done = null;
  const line = (l) => {
    if (!l.trim()) return;
    const e = JSON.parse(l);
    if (e.type === 'error') throw new Error(e.error);
    if (e.type === 'done') done = e;
    else onEvent(e);
  };
  for (;;) {
    const r = await reader.read();
    if (r.done) break;
    buf += dec.decode(r.value, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop();
    lines.forEach(line);
  }
  line(buf);
  if (!done) throw new Error('연결이 끊겼어요. 다시 보내 주세요.');
  return done;
}
