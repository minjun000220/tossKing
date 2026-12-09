import express from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, DATA_DIR, DATABASE_URL } from './db.js';
import { catalog, getItem, ALL_KEYS, units, strategies, PARTS, DIFFS } from './content/index.js';
import { estimate, estimateFromParts, finalItems } from '../shared/score.js';
import { toQuestions } from '../shared/questions.js';
import { gradeWithAI, aiEnabled, aiModel, transcribe } from './grader.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// JWT 비밀키: JWT_SECRET → (Postgres) DB 주소에서 파생 → (SQLite) data 폴더에 생성
function loadSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (DATABASE_URL) return crypto.createHash('sha256').update(`tossking:${DATABASE_URL}`).digest('hex');
  const file = path.join(DATA_DIR, '.jwt_secret');
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
  const s = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(file, s, { mode: 0o600 });
  return s;
}
const SECRET = loadSecret();
const COOKIE = 'tk_token';

export const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const routes = express.Router();
for (const m of ['get', 'post', 'put', 'patch', 'delete']) {
  const orig = routes[m].bind(routes);
  routes[m] = (p, ...handlers) =>
    orig(p, ...handlers.map((h) => (req, res, next) => Promise.resolve(h(req, res, next)).catch(next)));
}

app.use('/api', async (req, res, next) => {
  // 공개 상태가 바뀌면 바로 보여야 하므로 API 응답은 절대 캐시하지 않는다
  res.set('Cache-Control', 'no-store, private');
  try {
    req.db = await getDb();
    next();
  } catch (e) {
    console.error('DB 연결 실패:', e);
    next(new HttpError(503, '데이터베이스에 연결하지 못했습니다. 서버 설정(DATABASE_URL)을 확인하세요.'));
  }
});

const publicUser = (u) => u && { id: u.id, role: u.role, username: u.username, name: u.name, admin: !!u.is_admin };
const str = (v, max = 20000) => (typeof v === 'string' ? v.slice(0, max) : '');
const int = (v) => Number.parseInt(v, 10) || 0;
const parse = (s) => { try { return JSON.parse(s); } catch { return {}; } };

function setSession(req, res, user) {
  const token = jwt.sign({ uid: user.id }, SECRET, { expiresIn: '30d' });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: 30 * 24 * 3600 * 1000 });
}

async function currentUser(req) {
  const token = req.cookies[COOKIE];
  if (!token) return null;
  try {
    const { uid } = jwt.verify(token, SECRET);
    return (await req.db.get('SELECT * FROM tk_users WHERE id = ?', uid)) || null;
  } catch {
    return null;
  }
}

// 회원만: 모든 학습 자료 API 는 이 미들웨어 뒤에 있다.
async function auth(req, _res, next) {
  const user = await currentUser(req);
  if (!user) throw new HttpError(401, '로그인이 필요합니다.');
  if (!user.approved) throw new HttpError(403, '관리자 승인을 기다리는 중입니다.');
  req.user = user;
  next();
}
function adminOnly(req, _res, next) {
  if (!req.user.is_admin) throw new HttpError(403, '관리자만 할 수 있습니다.');
  next();
}
function teacherOnly(req, _res, next) {
  if (req.user.role !== 'teacher') throw new HttpError(403, '강사만 할 수 있습니다.');
  next();
}

// ---------- 권한 helpers ----------
const linkOf = (db, teacherId, studentId) =>
  db.get("SELECT * FROM tk_links WHERE teacher_id = ? AND student_id = ? AND status = 'accepted'", teacherId, studentId);

async function releasedKeys(db, studentId) {
  const rows = await db.all(
    `SELECT DISTINCT r.item_key FROM tk_releases r
     JOIN tk_links l ON l.teacher_id = r.teacher_id AND l.student_id = ? AND l.status = 'accepted'
     WHERE r.link_id = 0 OR r.link_id = l.id`, studentId);
  return new Set(rows.map((r) => r.item_key));
}

async function canAccess(db, user, key) {
  if (user.role === 'teacher') return true;
  return (await releasedKeys(db, user.id)).has(key);
}

async function areFriends(db, a, b) {
  return !!(await db.get(
    "SELECT 1 AS x FROM tk_friends WHERE status = 'accepted' AND ((requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?))",
    a, b, b, a));
}

// 진행 상황을 볼 수 있는가: 본인 / 연결된 강사 / 친구
async function viewLevel(db, viewer, targetId) {
  if (viewer.id === targetId) return 'self';
  if (viewer.is_admin) return 'teacher'; // 관리자는 모든 강사·학생을 담당 강사처럼 볼 수 있다
  if (viewer.role === 'teacher' && (await linkOf(db, viewer.id, targetId))) return 'teacher';
  if (await areFriends(db, viewer.id, targetId)) return 'friend';
  return null;
}

// Part 2 사진 덮어쓰기 (학생: 연결된 강사가 지정한 것)
async function overridesFor(db, user) {
  const rows = user.role === 'teacher'
    ? await db.all('SELECT item_key, image_url FROM tk_overrides WHERE teacher_id = ?', user.id)
    : await db.all(
      `SELECT o.item_key, o.image_url FROM tk_overrides o
       JOIN tk_links l ON l.teacher_id = o.teacher_id AND l.student_id = ? AND l.status = 'accepted'`, user.id);
  return Object.fromEntries(rows.map((r) => [r.item_key, r.image_url]));
}

// ---------- auth ----------
routes.post('/auth/signup', async (req, res) => {
  const role = req.body.role === 'teacher' ? 'teacher' : 'student';
  const username = str(req.body.username, 40).trim();
  const name = str(req.body.name, 40).trim();
  const password = str(req.body.password, 200);
  if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) throw new HttpError(400, '아이디는 영문/숫자 3~30자로 입력하세요.');
  if (!name) throw new HttpError(400, '이름을 입력하세요.');
  if (password.length < 6) throw new HttpError(400, '비밀번호는 6자 이상이어야 합니다.');
  if (await req.db.get('SELECT 1 AS x FROM tk_users WHERE lower(username) = lower(?)', username)) {
    throw new HttpError(409, '이미 사용 중인 아이디입니다.');
  }
  const hash = await bcrypt.hash(password, 10);
  // 강사는 관리자 승인 후에 로그인할 수 있다. 학생은 바로 가입.
  const approved = role === 'teacher' ? 0 : 1;
  const user = await req.db.get(
    'INSERT INTO tk_users (role, username, password_hash, name, approved) VALUES (?, ?, ?, ?, ?) RETURNING *', role, username, hash, name, approved);
  if (!approved) return res.json({ pending: true });
  setSession(req, res, user);
  res.json({ user: publicUser(user) });
});

routes.post('/auth/login', async (req, res) => {
  const user = await req.db.get('SELECT * FROM tk_users WHERE lower(username) = lower(?)', str(req.body.username, 40).trim());
  if (!user || !(await bcrypt.compare(str(req.body.password, 200), user.password_hash))) {
    throw new HttpError(401, '아이디 또는 비밀번호가 올바르지 않습니다.');
  }
  if (!user.approved) throw new HttpError(403, '관리자 승인을 기다리는 중입니다. 승인되면 로그인할 수 있어요.');
  setSession(req, res, user);
  res.json({ user: publicUser(user) });
});

routes.post('/auth/logout', async (_req, res) => {
  res.clearCookie(COOKIE);
  res.json({ ok: true });
});

routes.get('/auth/me', async (req, res) => {
  const u = await currentUser(req);
  res.json({ user: u && u.approved ? publicUser(u) : null });
});

// ---------- 최고 관리자 ----------
routes.get('/admin/overview', auth, adminOnly, async (req, res) => {
  const users = await req.db.all(`
    SELECT u.id, u.role, u.username, u.name, u.approved, u.is_admin, u.created_at,
      CAST((SELECT COUNT(*) FROM tk_attempts a WHERE a.user_id = u.id AND a.kind <> 'word') AS INTEGER) AS attempt_count,
      (SELECT MAX(a.created_at) FROM tk_attempts a WHERE a.user_id = u.id) AS last_at
    FROM tk_users u ORDER BY u.created_at DESC`);
  const links = await req.db.all("SELECT id, teacher_id, student_id, status FROM tk_links WHERE status <> 'rejected'");
  const byId = Object.fromEntries(users.map((u) => [u.id, u]));
  const teachers = users.filter((u) => u.role === 'teacher' && !u.is_admin).map((t) => ({
    ...t,
    students: links.filter((l) => l.teacher_id === t.id && byId[l.student_id]).map((l) => ({ ...byId[l.student_id], link_status: l.status })),
  }));
  const linked = new Set(links.filter((l) => l.status === 'accepted').map((l) => l.student_id));
  const students = users.filter((u) => u.role === 'student').map((s) => ({
    ...s,
    linked: linked.has(s.id),
    teachers: links.filter((l) => l.student_id === s.id && byId[l.teacher_id]).map((l) => ({ name: byId[l.teacher_id].name, username: byId[l.teacher_id].username, status: l.status })),
  }));
  res.json({
    pending: teachers.filter((t) => !t.approved),
    teachers: teachers.filter((t) => t.approved),
    students,
  });
});

routes.post('/admin/users/:id/approve', auth, adminOnly, async (req, res) => {
  const r = await req.db.run("UPDATE tk_users SET approved = 1 WHERE id = ? AND role = 'teacher'", int(req.params.id));
  if (!r.changes) throw new HttpError(404, '계정을 찾을 수 없습니다.');
  res.json({ ok: true });
});

// 강사/학생 계정 삭제 (관련 기록은 함께 지워진다)
routes.delete('/admin/users/:id', auth, adminOnly, async (req, res) => {
  const u = await req.db.get('SELECT * FROM tk_users WHERE id = ?', int(req.params.id));
  if (!u) throw new HttpError(404, '계정을 찾을 수 없습니다.');
  if (u.is_admin) throw new HttpError(400, '관리자 계정은 삭제할 수 없습니다.');
  await req.db.tx(async (q) => {
    await q.run('DELETE FROM tk_releases WHERE link_id IN (SELECT id FROM tk_links WHERE teacher_id = ? OR student_id = ?)', u.id, u.id);
    await q.run('DELETE FROM tk_releases WHERE teacher_id = ?', u.id);
    await q.run('DELETE FROM tk_links WHERE teacher_id = ? OR student_id = ?', u.id, u.id);
    await q.run('DELETE FROM tk_friends WHERE requester_id = ? OR addressee_id = ?', u.id, u.id);
    await q.run('DELETE FROM tk_attempts WHERE user_id = ?', u.id);
    await q.run('DELETE FROM tk_templates WHERE user_id = ?', u.id);
    await q.run('DELETE FROM tk_weak_words WHERE student_id = ? OR added_by = ?', u.id, u.id);
    await q.run('DELETE FROM tk_overrides WHERE teacher_id = ?', u.id);
    await q.run('DELETE FROM tk_users WHERE id = ?', u.id);
  });
  res.json({ ok: true });
});

routes.post('/auth/password', auth, async (req, res) => {
  const cur = str(req.body.current, 200);
  const next = str(req.body.password, 200);
  if (!(await bcrypt.compare(cur, req.user.password_hash))) throw new HttpError(400, '현재 비밀번호가 올바르지 않습니다.');
  if (next.length < 6) throw new HttpError(400, '새 비밀번호는 6자 이상이어야 합니다.');
  await req.db.run('UPDATE tk_users SET password_hash = ? WHERE id = ?', await bcrypt.hash(next, 10), req.user.id);
  res.json({ ok: true });
});

// ---------- 강사-학생 연결 ----------
routes.get('/links', auth, async (req, res) => {
  const u = req.user;
  const rows = u.role === 'teacher'
    ? await req.db.all(`
        SELECT l.*, s.name AS other_name, s.username AS other_username, s.id AS other_id,
          CAST((SELECT COUNT(*) FROM tk_attempts a WHERE a.user_id = s.id AND a.kind <> 'word') AS INTEGER) AS attempt_count,
          (SELECT MAX(a.created_at) FROM tk_attempts a WHERE a.user_id = s.id) AS last_at
        FROM tk_links l JOIN tk_users s ON s.id = l.student_id
        WHERE l.teacher_id = ? AND l.status <> 'rejected'
        ORDER BY CASE WHEN l.status = 'pending' THEN 0 ELSE 1 END, s.name`, u.id)
    : await req.db.all(`
        SELECT l.*, t.name AS other_name, t.username AS other_username, t.id AS other_id
        FROM tk_links l JOIN tk_users t ON t.id = l.teacher_id
        WHERE l.student_id = ? ORDER BY l.created_at DESC`, u.id);
  res.json({ links: rows });
});

routes.post('/links', auth, async (req, res) => {
  if (req.user.role !== 'student') throw new HttpError(403, '학생 계정만 강사에게 요청할 수 있습니다.');
  const teacher = await req.db.get("SELECT * FROM tk_users WHERE lower(username) = lower(?) AND role = 'teacher' AND approved = 1 AND is_admin = 0", str(req.body.teacherUsername, 40).trim());
  if (!teacher) throw new HttpError(404, '해당 아이디의 강사를 찾을 수 없습니다.');
  const existing = await req.db.get('SELECT * FROM tk_links WHERE teacher_id = ? AND student_id = ?', teacher.id, req.user.id);
  const message = str(req.body.message, 200);
  if (existing) {
    if (existing.status === 'accepted') throw new HttpError(409, '이미 연결된 강사입니다.');
    await req.db.run("UPDATE tk_links SET status = 'pending', message = ?, created_at = CURRENT_TIMESTAMP WHERE id = ?", message, existing.id);
  } else {
    await req.db.run('INSERT INTO tk_links (teacher_id, student_id, message) VALUES (?, ?, ?)', teacher.id, req.user.id, message);
  }
  res.json({ ok: true });
});

routes.post('/links/:id/:action(accept|reject)', auth, teacherOnly, async (req, res) => {
  const link = await req.db.get('SELECT * FROM tk_links WHERE id = ? AND teacher_id = ?', int(req.params.id), req.user.id);
  if (!link) throw new HttpError(404, '요청을 찾을 수 없습니다.');
  if (req.params.action === 'accept') await req.db.run("UPDATE tk_links SET status = 'accepted', accepted_at = CURRENT_TIMESTAMP WHERE id = ?", link.id);
  else await req.db.run("UPDATE tk_links SET status = 'rejected' WHERE id = ?", link.id);
  res.json({ ok: true });
});

routes.delete('/links/:id', auth, async (req, res) => {
  const link = await req.db.get('SELECT * FROM tk_links WHERE id = ?', int(req.params.id));
  if (!link || (link.teacher_id !== req.user.id && link.student_id !== req.user.id)) throw new HttpError(404, '연결을 찾을 수 없습니다.');
  await req.db.run('DELETE FROM tk_releases WHERE link_id = ?', link.id);
  await req.db.run('DELETE FROM tk_links WHERE id = ?', link.id);
  res.json({ ok: true });
});

// ---------- 학생 친구 (진행 상황 공유) ----------
routes.get('/friends', auth, async (req, res) => {
  const rows = await req.db.all(`
    SELECT f.*, u.id AS other_id, u.name AS other_name, u.username AS other_username,
      CASE WHEN f.requester_id = ? THEN 'out' ELSE 'in' END AS direction
    FROM tk_friends f JOIN tk_users u ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
    WHERE f.requester_id = ? OR f.addressee_id = ?
    ORDER BY f.status DESC, u.name`, req.user.id, req.user.id, req.user.id, req.user.id);
  res.json({ friends: rows });
});

routes.post('/friends', auth, async (req, res) => {
  if (req.user.role !== 'student') throw new HttpError(403, '학생만 친구를 추가할 수 있습니다.');
  const other = await req.db.get("SELECT * FROM tk_users WHERE lower(username) = lower(?) AND role = 'student'", str(req.body.username, 40).trim());
  if (!other) throw new HttpError(404, '해당 아이디의 학생을 찾을 수 없습니다.');
  if (other.id === req.user.id) throw new HttpError(400, '나 자신은 추가할 수 없어요.');
  const ex = await req.db.get(
    'SELECT * FROM tk_friends WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)',
    req.user.id, other.id, other.id, req.user.id);
  if (ex) {
    if (ex.status === 'accepted') throw new HttpError(409, '이미 친구예요.');
    // 상대가 이미 나에게 요청했다면 바로 수락
    if (ex.requester_id === other.id) {
      await req.db.run("UPDATE tk_friends SET status = 'accepted' WHERE id = ?", ex.id);
      return res.json({ ok: true, accepted: true });
    }
    throw new HttpError(409, '이미 요청을 보냈어요.');
  }
  await req.db.run('INSERT INTO tk_friends (requester_id, addressee_id) VALUES (?, ?)', req.user.id, other.id);
  res.json({ ok: true });
});

routes.post('/friends/:id/accept', auth, async (req, res) => {
  const r = await req.db.run("UPDATE tk_friends SET status = 'accepted' WHERE id = ? AND addressee_id = ?", int(req.params.id), req.user.id);
  if (!r.changes) throw new HttpError(404, '요청을 찾을 수 없습니다.');
  res.json({ ok: true });
});

routes.delete('/friends/:id', auth, async (req, res) => {
  await req.db.run('DELETE FROM tk_friends WHERE id = ? AND (requester_id = ? OR addressee_id = ?)', int(req.params.id), req.user.id, req.user.id);
  res.json({ ok: true });
});

// ---------- 자료 (회원 + 강사 공개분만) ----------
routes.get('/catalog', auth, async (req, res) => {
  const items = catalog();
  const doneRows = await req.db.all(
    "SELECT item_key, COUNT(*) AS n, MAX(est) AS best, MAX(score) AS top FROM tk_attempts WHERE user_id = ? AND kind <> 'word' GROUP BY item_key", req.user.id);
  const done = Object.fromEntries(doneRows.map((r) => [r.item_key, { n: Number(r.n), best: r.best, top: r.top }]));
  const meta = { parts: PARTS, diffs: DIFFS, done };
  if (req.user.role === 'teacher') {
    const rows = await req.db.all('SELECT link_id, item_key FROM tk_releases WHERE teacher_id = ?', req.user.id);
    const rel = {};
    for (const r of rows) (rel[r.item_key] ||= []).push(r.link_id);
    return res.json({ ...meta, items: items.map((x) => ({ ...x, released: true, scope: rel[x.key] || [] })) });
  }
  const keys = await releasedKeys(req.db, req.user.id);
  const myLinks = await req.db.all(
    'SELECT l.status, t.name, t.username FROM tk_links l JOIN tk_users t ON t.id = l.teacher_id WHERE l.student_id = ?', req.user.id);
  const teachers = myLinks.filter((l) => l.status === 'accepted').map((l) => ({ name: l.name, username: l.username }));
  const pending = myLinks.filter((l) => l.status === 'pending').map((l) => ({ name: l.name, username: l.username }));
  res.json({ ...meta, hasTeacher: teachers.length > 0, teachers, pending, releasedCount: keys.size, items: items.map((x) => ({ ...x, released: keys.has(x.key) })) });
});

routes.get('/items/:key', auth, async (req, res) => {
  const key = req.params.key;
  const item = getItem(key);
  if (!item) throw new HttpError(404, '자료를 찾을 수 없습니다.');
  if (!(await canAccess(req.db, req.user, key))) throw new HttpError(403, '아직 강사가 공개하지 않은 자료입니다.');
  const ov = await overridesFor(req.db, req.user);
  if (item.part === 2 && ov[key]) item.image = ov[key];
  if (item.questions) item.questions.forEach((q) => { if (q.part === 2 && ov[q.key]) q.image = ov[q.key]; });
  res.json({ item });
});

routes.get('/strategies', auth, async (_req, res) => {
  res.json({ parts: PARTS, strategies });
});

routes.get('/words', auth, async (req, res) => {
  const keys = req.user.role === 'teacher' ? null : await releasedKeys(req.db, req.user.id);
  const list = units.map((u) => (!keys || keys.has(`words:${u.id}`) ? u : { id: u.id, title: u.title, desc: u.desc, locked: true, count: u.words.length }));
  const weak = req.user.role === 'student'
    ? await req.db.all('SELECT w.*, u.name AS added_by_name, u.role AS added_by_role FROM tk_weak_words w JOIN tk_users u ON u.id = w.added_by WHERE w.student_id = ? ORDER BY w.created_at DESC', req.user.id)
    : [];
  // 단어별 최근 연습 결과
  const stats = await req.db.all("SELECT item_key, score FROM tk_attempts WHERE user_id = ? AND kind = 'word' ORDER BY id DESC LIMIT 2000", req.user.id);
  const wordStats = {};
  for (const s of stats) {
    const w = (wordStats[s.item_key.toLowerCase()] ||= { tries: 0, ok: 0, last: null });
    w.tries++; if (s.score >= 1) w.ok++; if (w.last === null) w.last = s.score >= 1;
  }
  res.json({ units: list, weak, wordStats });
});

// ---------- 공개 관리 (강사) ----------
routes.post('/releases', auth, teacherOnly, async (req, res) => {
  const keys = (Array.isArray(req.body.keys) ? req.body.keys : []).filter((k) => ALL_KEYS.has(k));
  const linkId = int(req.body.linkId);
  if (linkId && !(await req.db.get("SELECT 1 AS x FROM tk_links WHERE id = ? AND teacher_id = ? AND status = 'accepted'", linkId, req.user.id))) {
    throw new HttpError(404, '학생을 찾을 수 없습니다.');
  }
  await req.db.tx(async (q) => {
    for (const k of keys) {
      if (req.body.on) {
        if (!(await q.get('SELECT 1 AS x FROM tk_releases WHERE teacher_id = ? AND link_id = ? AND item_key = ?', req.user.id, linkId, k))) {
          await q.run('INSERT INTO tk_releases (teacher_id, link_id, item_key) VALUES (?, ?, ?)', req.user.id, linkId, k);
        }
      } else {
        await q.run('DELETE FROM tk_releases WHERE teacher_id = ? AND link_id = ? AND item_key = ?', req.user.id, linkId, k);
      }
    }
  });
  res.json({ ok: true, count: keys.length });
});

routes.put('/overrides', auth, teacherOnly, async (req, res) => {
  const key = str(req.body.key, 100);
  const url = str(req.body.url, 1000).trim();
  if (!/^(p2:p2-\d+|mock:\d+:q[34])$/.test(key)) throw new HttpError(400, 'Part 2 사진만 바꿀 수 있습니다.');
  if (url && !/^https?:\/\//.test(url)) throw new HttpError(400, 'http(s):// 로 시작하는 이미지 주소를 입력하세요.');
  await req.db.run('DELETE FROM tk_overrides WHERE teacher_id = ? AND item_key = ?', req.user.id, key);
  if (url) await req.db.run('INSERT INTO tk_overrides (teacher_id, item_key, image_url) VALUES (?, ?, ?)', req.user.id, key, url);
  res.json({ ok: true });
});

// ---------- AI 채점 (OPENAI_API_KEY 있을 때만, 없으면 클라이언트 자체 채점) ----------
routes.get('/config', async (_req, res) => {
  res.json({ aiGrading: aiEnabled(), model: aiEnabled() ? aiModel() : null, transcribe: aiEnabled() });
});

// 녹음 파일 → 글자. 본문은 오디오 그대로 (최대 4MB, Vercel 요청 크기 한도 안쪽)
routes.post('/transcribe', express.raw({ type: () => true, limit: '4mb' }), auth, async (req, res) => {
  const buf = Buffer.isBuffer(req.body) ? req.body : null;
  if (!buf || buf.length < 500) return res.json({ text: '' });
  const r = await transcribe(buf, String(req.headers['content-type'] || ''));
  if (r.error) throw new HttpError(r.error === 'no-key' ? 501 : 502, r.error === 'bad-key' ? '받아쓰기 서버 키(OPENAI_API_KEY)가 올바르지 않습니다.' : '녹음을 글자로 바꾸지 못했습니다.');
  res.json({ text: r.text });
});

routes.post('/grade', auth, async (req, res) => {
  if (!aiEnabled()) return res.json({ ai: false });
  const key = str(req.body.itemKey, 100);
  if (!(await canAccess(req.db, req.user, key))) throw new HttpError(403, '공개되지 않은 자료입니다.');
  const questions = toQuestions(getItem(key));
  if (!questions.length) throw new HttpError(404, '자료를 찾을 수 없습니다.');
  const answers = (Array.isArray(req.body.answers) ? req.body.answers : []).slice(0, questions.length).map((a) => ({
    transcript: str(a?.transcript, 3000), duration: Math.round(Number(a?.duration) || 0),
    accuracy: Number(a?.accuracy) || undefined, auto: Number(a?.auto) || 0,
  }));
  // 무응답은 AI 에 보내지 않고 0점
  const idx = questions.map((_, i) => i).filter((i) => answers[i]?.transcript?.trim());
  const results = questions.map(() => null);
  if (idx.length) {
    const graded = await gradeWithAI(idx.map((i) => questions[i]), idx.map((i) => answers[i]));
    if (!graded) return res.json({ ai: false, error: 'AI 채점에 실패해서 자체 채점 결과를 사용합니다.' });
    idx.forEach((i, k) => { results[i] = graded[k]; });
  }
  res.json({ ai: true, model: aiModel(), results: results.map((r) => r || { score: 0, feedback: '응답이 없어 0점입니다.', corrections: [], better: '' }) });
});

// ---------- 기록 / 채점 ----------
function summarize(data) {
  const items = finalItems(data);
  const est = estimate(items);
  const avg = items.length ? items.reduce((s, x) => s + (x.score || 0), 0) / items.length : null;
  return { score: avg === null ? null : Math.round(avg * 100) / 100, est: est ? est.score : null };
}

routes.post('/attempts', auth, async (req, res) => {
  const kind = ['practice', 'mock', 'word'].includes(req.body.kind) ? req.body.kind : null;
  if (!kind) throw new HttpError(400, '잘못된 기록입니다.');
  const key = str(req.body.itemKey, 100);
  if (kind !== 'word' && !(await canAccess(req.db, req.user, key))) throw new HttpError(403, '공개되지 않은 자료입니다.');
  const data = req.body.data && typeof req.body.data === 'object' ? req.body.data : {};
  if (Array.isArray(data.items)) {
    data.items = data.items.slice(0, 20).map((x) => ({ ...x, auto: Math.max(0, Math.min(3, Number(x.auto) || 0)), teacher: undefined }));
  }
  let score, est;
  if (kind === 'word') { score = req.body.ok ? 1 : 0; est = null; } else ({ score, est } = summarize(data));
  const json = JSON.stringify(data).slice(0, 200000);
  const row = await req.db.get(
    'INSERT INTO tk_attempts (user_id, kind, part, item_key, title, score, est, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id',
    req.user.id, kind, int(req.body.part), kind === 'word' ? key.toLowerCase() : key, str(req.body.title, 200), score, est, json);
  res.json({ ok: true, id: row.id, score, est });
});

const attemptRow = (a, full) => ({
  id: a.id, kind: a.kind, part: a.part, item_key: a.item_key, title: a.title, score: a.score, est: a.est,
  feedback: a.feedback, reviewed: !!a.reviewed_by, created_at: a.created_at, ...(full ? { data: parse(a.data) } : {}),
});

routes.get('/attempts/:id', auth, async (req, res) => {
  const a = await req.db.get('SELECT * FROM tk_attempts WHERE id = ?', int(req.params.id));
  if (!a) throw new HttpError(404, '기록을 찾을 수 없습니다.');
  const lvl = await viewLevel(req.db, req.user, a.user_id);
  if (lvl !== 'self' && lvl !== 'teacher') throw new HttpError(403, '볼 수 없는 기록입니다.');
  const owner = await req.db.get('SELECT * FROM tk_users WHERE id = ?', a.user_id);
  res.json({ attempt: attemptRow(a, true), owner: publicUser(owner), canReview: lvl === 'teacher' });
});

// 강사 채점 수정 + 피드백
routes.put('/attempts/:id/review', auth, teacherOnly, async (req, res) => {
  const a = await req.db.get('SELECT * FROM tk_attempts WHERE id = ?', int(req.params.id));
  if (!a || !(req.user.is_admin || await linkOf(req.db, req.user.id, a.user_id))) throw new HttpError(404, '기록을 찾을 수 없습니다.');
  const data = parse(a.data);
  const scores = req.body.scores || {};
  (data.items || []).forEach((x, i) => {
    const v = scores[i];
    if (v === null || v === '') delete x.teacher;
    else if (v !== undefined) x.teacher = Math.max(0, Math.min(3, Number(v)));
  });
  const { score, est } = summarize(data);
  await req.db.run('UPDATE tk_attempts SET data = ?, score = ?, est = ?, feedback = ?, reviewed_by = ? WHERE id = ?',
    JSON.stringify(data), score, est, str(req.body.feedback, 5000), req.user.id, a.id);
  res.json({ ok: true, score, est });
});

routes.delete('/attempts/:id', auth, async (req, res) => {
  const a = await req.db.get('SELECT * FROM tk_attempts WHERE id = ?', int(req.params.id));
  if (!a) throw new HttpError(404, '기록을 찾을 수 없습니다.');
  const lvl = await viewLevel(req.db, req.user, a.user_id);
  if (lvl !== 'self' && lvl !== 'teacher') throw new HttpError(403, '삭제할 수 없습니다.');
  await req.db.run('DELETE FROM tk_attempts WHERE id = ?', a.id);
  res.json({ ok: true });
});

// ---------- 진행 상황 (본인 / 강사 / 친구) ----------
async function progressOf(db, userId) {
  const rows = await db.all('SELECT * FROM tk_attempts WHERE user_id = ? ORDER BY id DESC LIMIT 600', userId);
  const partScores = { 1: [], 2: [], 3: [], 4: [], 5: [] };
  const practiceDone = { 1: new Set(), 2: new Set(), 3: new Set(), 4: new Set(), 5: new Set() };
  const practiceCount = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const mocks = [];
  const mistakes = {};
  let wordTries = 0, wordOk = 0;
  const recent = [];
  const days = new Set();
  for (const a of rows) {
    days.add(String(a.created_at).slice(0, 10));
    if (a.kind === 'word') { wordTries++; if (a.score >= 1) wordOk++; continue; }
    const data = parse(a.data);
    for (const it of finalItems(data)) {
      if (partScores[it.part] && partScores[it.part].length < 8 && typeof it.score === 'number') partScores[it.part].push(it.score);
      for (const m of it.mistakes || []) {
        const w = String(m.word || '').toLowerCase();
        if (!w) continue;
        (mistakes[w] ||= { word: w, count: 0, heard: {} }).count++;
        if (m.heard) mistakes[w].heard[m.heard] = (mistakes[w].heard[m.heard] || 0) + 1;
      }
    }
    if (a.kind === 'practice') { practiceCount[a.part]++; practiceDone[a.part]?.add(a.item_key); }
    if (a.kind === 'mock') mocks.push(attemptRow(a));
    if (recent.length < 15) recent.push(attemptRow(a));
  }
  const partAvg = {};
  for (const p of [1, 2, 3, 4, 5]) if (partScores[p].length) partAvg[p] = Math.round((partScores[p].reduce((s, x) => s + x, 0) / partScores[p].length) * 100) / 100;
  const topMistakes = Object.values(mistakes).sort((a, b) => b.count - a.count).slice(0, 20)
    .map((m) => ({ word: m.word, count: m.count, heard: Object.entries(m.heard).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([h]) => h) }));
  return {
    estimate: estimateFromParts(partAvg),
    partAvg,
    practice: Object.fromEntries([1, 2, 3, 4, 5].map((p) => [p, { done: practiceDone[p].size, count: practiceCount[p] }])),
    mocks,
    mockDone: new Set(mocks.map((m) => m.item_key)).size,
    bestMock: mocks.reduce((b, m) => (m.est != null && (b == null || m.est > b) ? m.est : b), null),
    words: { tries: wordTries, ok: wordOk },
    topMistakes,
    recent,
    activeDays: days.size,
  };
}

routes.get('/progress/:userId', auth, async (req, res) => {
  const targetId = req.params.userId === 'me' ? req.user.id : int(req.params.userId);
  const lvl = await viewLevel(req.db, req.user, targetId);
  if (!lvl) throw new HttpError(403, '진행 상황을 볼 수 없습니다. 친구 또는 담당 강사만 볼 수 있어요.');
  const target = await req.db.get('SELECT * FROM tk_users WHERE id = ?', targetId);
  const p = await progressOf(req.db, targetId);
  if (lvl === 'friend') { delete p.topMistakes; }
  const keys = target.role === 'student' ? await releasedKeys(req.db, targetId) : new Set();
  res.json({ user: publicUser(target), level: lvl, released: keys.size, ...p });
});

// ---------- 약점 단어 ----------
routes.get('/weak-words', auth, async (req, res) => {
  const sid = req.query.student ? int(req.query.student) : req.user.id;
  const lvl = await viewLevel(req.db, req.user, sid);
  if (lvl !== 'self' && lvl !== 'teacher') throw new HttpError(403, '볼 수 없습니다.');
  res.json({ words: await req.db.all('SELECT * FROM tk_weak_words WHERE student_id = ? ORDER BY created_at DESC', sid) });
});

routes.post('/weak-words', auth, async (req, res) => {
  const sid = req.body.studentId ? int(req.body.studentId) : req.user.id;
  const lvl = await viewLevel(req.db, req.user, sid);
  if (lvl !== 'self' && lvl !== 'teacher') throw new HttpError(403, '추가할 수 없습니다.');
  const words = str(req.body.word, 2000).split(/[,\n]/).map((w) => w.trim()).filter(Boolean).slice(0, 50);
  if (!words.length) throw new HttpError(400, '단어를 입력하세요.');
  const existing = new Set((await req.db.all('SELECT word FROM tk_weak_words WHERE student_id = ?', sid)).map((r) => r.word.toLowerCase()));
  let added = 0;
  for (const w of words) {
    if (existing.has(w.toLowerCase())) continue;
    await req.db.run('INSERT INTO tk_weak_words (student_id, word, note, added_by) VALUES (?, ?, ?, ?)', sid, w.slice(0, 60), str(req.body.note, 300), req.user.id);
    existing.add(w.toLowerCase());
    added++;
  }
  res.json({ ok: true, added });
});

routes.delete('/weak-words/:id', auth, async (req, res) => {
  const w = await req.db.get('SELECT * FROM tk_weak_words WHERE id = ?', int(req.params.id));
  if (!w) throw new HttpError(404, '단어를 찾을 수 없습니다.');
  const lvl = await viewLevel(req.db, req.user, w.student_id);
  if (lvl !== 'self' && lvl !== 'teacher') throw new HttpError(403, '삭제할 수 없습니다.');
  await req.db.run('DELETE FROM tk_weak_words WHERE id = ?', w.id);
  res.json({ ok: true });
});

// ---------- 답안 템플릿 / 전략 ----------
// 템플릿 같이 보기·고치기: 작성자 본인 + 연결된 강사↔학생 (관리자는 모든 학생 것)
// - 강사: 내 학생들이 만든 템플릿 전부
// - 학생: 연결된 선생님이 학생에게 공유한 템플릿
async function templateEditable(db, user, t) {
  if (t.user_id === user.id) return true;
  const author = await db.get('SELECT id, role FROM tk_users WHERE id = ?', t.user_id);
  if (!author) return false;
  if (user.role === 'teacher' && author.role === 'student') return user.is_admin || !!(await linkOf(db, user.id, author.id));
  if (user.role === 'student' && author.role === 'teacher') return !!t.shared && !!(await linkOf(db, author.id, user.id));
  return false;
}

routes.get('/templates', auth, async (req, res) => {
  const mine = await req.db.all('SELECT * FROM tk_templates WHERE user_id = ? ORDER BY part, updated_at DESC', req.user.id);
  let shared = [];
  if (req.user.role === 'student') {
    shared = await req.db.all(`
        SELECT t.*, u.name AS author, u.role AS author_role FROM tk_templates t
        JOIN tk_links l ON l.teacher_id = t.user_id AND l.student_id = ? AND l.status = 'accepted'
        JOIN tk_users u ON u.id = t.user_id
        WHERE t.shared = 1 ORDER BY t.part, t.updated_at DESC`, req.user.id);
  } else if (req.user.is_admin) {
    shared = await req.db.all(`
        SELECT t.*, u.name AS author, u.role AS author_role FROM tk_templates t
        JOIN tk_users u ON u.id = t.user_id
        WHERE u.role = 'student' ORDER BY t.part, t.updated_at DESC`);
  } else {
    shared = await req.db.all(`
        SELECT t.*, u.name AS author, u.role AS author_role FROM tk_templates t
        JOIN tk_links l ON l.student_id = t.user_id AND l.teacher_id = ? AND l.status = 'accepted'
        JOIN tk_users u ON u.id = t.user_id
        ORDER BY t.part, t.updated_at DESC`, req.user.id);
  }
  res.json({ mine, shared, strategies, parts: PARTS });
});

routes.post('/templates', auth, async (req, res) => {
  const part = int(req.body.part);
  if (part < 1 || part > 5) throw new HttpError(400, '파트를 선택하세요.');
  const title = str(req.body.title, 100).trim() || '내 템플릿';
  const row = await req.db.get(
    'INSERT INTO tk_templates (user_id, part, title, body, shared) VALUES (?, ?, ?, ?, ?) RETURNING *',
    req.user.id, part, title, str(req.body.body, 10000), req.user.role === 'teacher' && req.body.shared ? 1 : 0);
  res.json({ template: row });
});

routes.put('/templates/:id', auth, async (req, res) => {
  const t = await req.db.get('SELECT * FROM tk_templates WHERE id = ?', int(req.params.id));
  if (!t || !(await templateEditable(req.db, req.user, t))) throw new HttpError(404, '템플릿을 찾을 수 없습니다.');
  // 학생 공유 여부는 작성자(강사) 본인만 바꾼다
  const owner = t.user_id === req.user.id;
  const part = int(req.body.part) || t.part;
  await req.db.run('UPDATE tk_templates SET part = ?, title = ?, body = ?, shared = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    Math.min(5, Math.max(1, part)), str(req.body.title ?? t.title, 100).trim() || t.title, str(req.body.body ?? t.body, 10000),
    (owner ? req.user.role === 'teacher' && (req.body.shared ?? t.shared) : t.shared) ? 1 : 0, t.id);
  res.json({ ok: true });
});

routes.delete('/templates/:id', auth, async (req, res) => {
  await req.db.run('DELETE FROM tk_templates WHERE id = ? AND user_id = ?', int(req.params.id), req.user.id);
  res.json({ ok: true });
});

routes.get('/health', async (req, res) => {
  await req.db.get('SELECT 1 AS x');
  res.json({ ok: true, db: req.db.kind });
});

app.use('/api', routes);
app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Not found')));

// ---------- 프론트엔드 (자체 서버로 실행할 때만; Vercel 은 정적 파일을 따로 서빙) ----------
const dist = path.resolve(__dirname, '../dist');
if (!process.env.VERCEL && fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status === 500 ? '서버 오류가 발생했습니다.' : err.message });
});

export default app;
