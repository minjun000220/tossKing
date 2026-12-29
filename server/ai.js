// AI 연결 설정 (채점과 AI 튜터가 함께 쓴다). 아래 둘 중 하나가 있으면 켜진다.
//  1) 아벤어학원 레벨테스트 사이트의 AI 를 빌려 쓰기 (권장, OpenAI 키 필요 없음)
//     AI_PROXY_URL = 레벨테스트 사이트 주소 (예: https://xxx.vercel.app)
//     AI_PROXY_KEY = 그 사이트 PARTNER_API_KEYS 에 등록한 이 사이트용 키
//  2) OPENAI_API_KEY 로 OpenAI 직접 호출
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

export const chatCompletions = (body, signal) => fetch(`${BASE}/chat/completions`, {
  method: 'POST',
  signal,
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
  body: JSON.stringify({ model: MODEL, ...body }),
});
