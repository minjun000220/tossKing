// AI 채점. 아래 둘 중 하나가 설정되어 있으면 켜진다.
//  1) 아벤어학원 레벨테스트 사이트의 AI 를 빌려 쓰기 (권장, OpenAI 키 필요 없음)
//     AI_PROXY_URL = 레벨테스트 사이트 주소 (예: https://xxx.vercel.app)
//     AI_PROXY_KEY = 그 사이트 PARTNER_API_KEYS 에 등록한 이 사이트용 키
//  2) OPENAI_API_KEY 로 OpenAI 직접 호출
// 키가 없거나 호출이 실패하면 null 을 돌려주고, 클라이언트는 자체 채점 결과를 그대로 쓴다.
// 키는 서버에서만 쓰고 브라우저에는 보내지 않는다.
const clean = (v) => String(v || '').trim().replace(/^['"]|['"]$/g, '').replace(/^Bearer\s+/i, '').trim();
const PROXY_URL = clean(process.env.AI_PROXY_URL).replace(/\/+$/, '');
const PROXY_KEY = clean(process.env.AI_PROXY_KEY);
const USE_PROXY = !!(PROXY_URL && PROXY_KEY);
const KEY = USE_PROXY ? PROXY_KEY : clean(process.env.OPENAI_API_KEY || process.env.OPEN_AI_KEY);
const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const BASE = USE_PROXY
  ? (/\/v1$/.test(PROXY_URL) ? PROXY_URL : `${PROXY_URL}/api/partner/v1`)
  : (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');

export const aiEnabled = () => !!KEY;
export const aiModel = () => MODEL;

const RUBRIC = `You are a certified TOEIC Speaking rater. Grade each response like the official test: Parts 1-4 on a 0-3 scale, Part 5 (Q11) on a 0-5 scale. Use one decimal place (e.g. 2.4). Be strict: a full score needs a near-native, complete, well-organized answer; typical intermediate learners should land around the middle.
The student's speech was transcribed by a browser speech recognizer, so ignore capitalization/punctuation and minor recognition noise.
Rubric:
- Part 1 (Read aloud): the system already measured word-level pronunciation accuracy (given). Keep the score close to the given auto score; only adjust by 1 if fluency/completeness clearly differ.
- Part 2 (Describe a picture, 30s): 3 = describes main features of the picture in several connected sentences with appropriate vocabulary & grammar; 2 = relevant but limited/with noticeable errors; 1 = very limited, mostly irrelevant or fragments; 0 = no response or unrelated.
- Part 3 (Respond to questions; Q5/Q6 15s, Q7 30s): 3 = fully answers ALL parts of the question, relevant, coherent, generally accurate; 2 = answers but incomplete, or with errors that sometimes obscure meaning; 1 = barely related or very limited; 0 = no answer.
- Part 4 (Use provided information; Q8/Q9 15s, Q10 30s): 3 = provides the correct information from the table accurately (Q9: corrects the wrong information; Q10: covers ALL matching items); 2 = partly correct or incomplete; 1 = mostly incorrect information; 0 = no answer.
- Part 5 (Express an opinion, 60s, 0-5): 5 = clear opinion with two well-developed reasons and a specific example, fluent, coherent, accurate grammar and varied vocabulary; 4 = clear and well supported but with minor lapses; 3 = opinion supported but development or language noticeably limited; 2 = limited development, frequent errors; 1 = very limited, hard to follow; 0 = no response.
For each response return:
- "score": number with one decimal, 0-3 (Part 5: 0-5)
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
    return results.map((r, i) => ({
      score: Math.round(Math.max(0, Math.min(questions[i].part === 5 ? 5 : 3, Number(r.score) || 0)) * 10) / 10,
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
