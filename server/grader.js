// AI 채점 (OpenAI). OPENAI_API_KEY 가 없거나 호출이 실패하면 null 을 돌려주고,
// 클라이언트는 자체 채점 결과를 그대로 쓴다.
const KEY = process.env.OPENAI_API_KEY || process.env.OPEN_AI_KEY || '';
const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const BASE = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');

export const aiEnabled = () => !!KEY;
export const aiModel = () => MODEL;

const RUBRIC = `You are a certified TOEIC Speaking rater. Grade each response on a 0-3 scale.
The student's speech was transcribed by a browser speech recognizer, so ignore capitalization/punctuation and minor recognition noise.
Rubric (0-3 for every question):
- Part 1 (Read aloud): the system already measured word-level pronunciation accuracy (given). Keep the score close to the given auto score; only adjust by 1 if fluency/completeness clearly differ.
- Part 2 (Describe a picture, 30s): 3 = describes main features of the picture in several connected sentences with appropriate vocabulary & grammar; 2 = relevant but limited/with noticeable errors; 1 = very limited, mostly irrelevant or fragments; 0 = no response or unrelated.
- Part 3 (Respond to questions; Q5/Q6 15s, Q7 30s): 3 = fully answers ALL parts of the question, relevant, coherent, generally accurate; 2 = answers but incomplete, or with errors that sometimes obscure meaning; 1 = barely related or very limited; 0 = no answer.
- Part 4 (Use provided information; Q8/Q9 15s, Q10 30s): 3 = provides the correct information from the table accurately (Q9: corrects the wrong information; Q10: covers ALL matching items); 2 = partly correct or incomplete; 1 = mostly incorrect information; 0 = no answer.
- Part 5 (Express an opinion, 60s): 3 = clear opinion supported by well-developed reasons/examples, coherent and mostly accurate language (on the official 0-5 scale this would be 4-5); 2 = opinion with limited development or frequent errors; 1 = very limited, hard to follow; 0 = no response.
For each response return:
- "score": integer 0-3
- "feedback": 2-3 sentences of feedback in Korean (strengths and the most important fix)
- "corrections": up to 3 objects {"wrong": phrase the student said, "better": corrected natural English}
- "better": an improved model answer in English at the student's level (Part 1: empty string)
Return JSON only: {"results":[{"score":..,"feedback":"..","corrections":[..],"better":".."}, ...]} in the same order as given.`;

function describe(q, a) {
  const lines = [`Part ${q.part}${q.no ? ` (Q${q.no})` : ''}, response time ${q.speak}s, actual speaking ${a.duration || '?'}s`];
  if (q.part === 1) lines.push(`Text to read: ${q.text}`, `Auto pronunciation accuracy: ${a.accuracy ?? '?'}%, auto score: ${a.auto}`);
  if (q.part === 2) lines.push(`Picture content (what a photo shows): ${q.description}`);
  if (q.part === 3) lines.push(`Situation: ${q.intro}`, `Question: ${q.question}`);
  if (q.part === 4) {
    const info = q.info || {};
    lines.push(`Information table: ${info.title} | ${(info.sub || []).join(' | ')} | columns: ${(info.head || []).join(', ')}`,
      ...(info.rows || []).map((r) => `  - ${r.join(' | ')}`), info.foot ? `  Note: ${info.foot}` : '', `Question: ${q.question}`);
  }
  if (q.part === 5) lines.push(`Question: ${q.question}`);
  lines.push(`Student response (transcript): "${(a.transcript || '').slice(0, 2500)}"`);
  return lines.filter(Boolean).join('\n');
}

export async function gradeWithAI(questions, answers) {
  if (!KEY) return null;
  const user = questions.map((q, i) => `### Response ${i + 1}\n${describe(q, answers[i] || {})}`).join('\n\n');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
  try {
    const res = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: RUBRIC }, { role: 'user', content: user }],
      }),
    });
    if (!res.ok) {
      console.error('AI 채점 실패:', res.status, (await res.text()).slice(0, 300));
      return null;
    }
    const data = await res.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
    const results = Array.isArray(parsed.results) ? parsed.results : [];
    if (results.length !== questions.length) return null;
    return results.map((r) => ({
      score: Math.max(0, Math.min(3, Math.round(Number(r.score) || 0))),
      feedback: String(r.feedback || '').slice(0, 1000),
      corrections: (Array.isArray(r.corrections) ? r.corrections : []).slice(0, 3).map((c) => ({ wrong: String(c.wrong || '').slice(0, 200), better: String(c.better || '').slice(0, 300) })),
      better: String(r.better || '').slice(0, 2000),
    }));
  } catch (e) {
    console.error('AI 채점 오류:', e.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}


// 음성 → 글자 (아이폰 홈 화면 앱처럼 브라우저 받아쓰기가 막힌 곳에서 사용)
const STT_MODEL = process.env.OPENAI_STT_MODEL || 'whisper-1';
export async function transcribe(buf, mime) {
  if (!KEY) return { error: 'no-key' };
  const ext = /mp4|m4a|aac/.test(mime) ? 'mp4' : /ogg/.test(mime) ? 'ogg' : /wav/.test(mime) ? 'wav' : 'webm';
  const form = new FormData();
  form.append('file', new Blob([buf], { type: mime || 'audio/webm' }), `answer.${ext}`);
  form.append('model', STT_MODEL);
  form.append('language', 'en');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 40000);
  try {
    const res = await fetch(`${BASE}/audio/transcriptions`, { method: 'POST', signal: ctrl.signal, headers: { Authorization: `Bearer ${KEY}` }, body: form });
    if (!res.ok) {
      console.error('받아쓰기 실패:', res.status, (await res.text()).slice(0, 300));
      return { error: res.status === 401 ? 'bad-key' : 'failed' };
    }
    const data = await res.json();
    return { text: String(data.text || '').trim() };
  } catch (e) {
    console.error('받아쓰기 오류:', e.message);
    return { error: 'failed' };
  } finally {
    clearTimeout(timer);
  }
}
