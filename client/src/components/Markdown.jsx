// AI 답변용 간단한 마크다운: 굵게, `코드`, 제목, 목록, 코드 블록. HTML 은 그대로 글자로 보인다.
const inline = (s) => s.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g).map((t, i) => {
  if (/^\*\*[^*]+\*\*$/.test(t)) return <strong key={i}>{t.slice(2, -2)}</strong>;
  if (/^`[^`]+`$/.test(t)) return <code key={i}>{t.slice(1, -1)}</code>;
  return t;
});

export default function Markdown({ text }) {
  const blocks = [];
  let code = null;
  for (const l of text.split('\n')) {
    if (/^\s*```/.test(l)) {
      if (code) code = null;
      else blocks.push(code = { type: 'code', lines: [] });
      continue;
    }
    if (code) { code.lines.push(l); continue; }
    const li = l.match(/^\s*([-*•]|(\d+)[.)])\s+(.*)$/);
    const h = l.match(/^#{1,6}\s+(.*)$/);
    const last = blocks[blocks.length - 1];
    if (li) {
      const type = li[2] ? 'ol' : 'ul';
      if (last?.type === type) last.lines.push(li[3]);
      else blocks.push({ type, start: Number(li[2]) || 1, lines: [li[3]] });
    } else if (h) blocks.push({ type: 'h', lines: [h[1]] });
    else if (!l.trim()) blocks.push({ type: 'gap', lines: [] });
    else if (last?.type === 'p') last.lines.push(l);
    else blocks.push({ type: 'p', lines: [l] });
  }
  return blocks.map((b, i) => {
    if (b.type === 'gap') return null;
    if (b.type === 'code') return <pre key={i}>{b.lines.join('\n')}</pre>;
    if (b.type === 'h') return <h4 key={i}>{inline(b.lines[0])}</h4>;
    if (b.type === 'ul') return <ul key={i}>{b.lines.map((x, k) => <li key={k}>{inline(x)}</li>)}</ul>;
    if (b.type === 'ol') return <ol key={i} start={b.start}>{b.lines.map((x, k) => <li key={k}>{inline(x)}</li>)}</ol>;
    return <p key={i}>{inline(b.lines.join('\n'))}</p>;
  });
}
