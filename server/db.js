// 데이터베이스 어댑터
//  - DATABASE_URL / POSTGRES_URL 이 있으면 Postgres (Vercel + Neon 등 배포용)
//  - 없으면 로컬 SQLite 파일 (개발/자체 서버용, Node 22.13+ 내장 node:sqlite)
// 쿼리는 ? 자리표시자로 작성하고, 두 DB 에서 모두 동작하는 SQL 만 사용한다.
//
// 사용법: await db.all(sql, ...params) / db.get / db.run, await tx(async (q) => ...)

import path from 'node:path';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';

export const DATABASE_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
export const DATA_DIR = process.env.DATA_DIR || path.resolve('data');

const PG_SCHEMA = `
CREATE TABLE IF NOT EXISTS tk_users (
  id SERIAL PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('teacher','student')),
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS tk_users_username_lower ON tk_users (lower(username));

-- 강사-학생 연결 (학생이 강사 아이디로 요청 → 강사 수락)
CREATE TABLE IF NOT EXISTS tk_links (
  id SERIAL PRIMARY KEY,
  teacher_id INTEGER NOT NULL REFERENCES tk_users(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES tk_users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected')),
  message TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  accepted_at TIMESTAMPTZ,
  UNIQUE (teacher_id, student_id)
);

-- 학생끼리 친구 (진행 상황 공유)
CREATE TABLE IF NOT EXISTS tk_friends (
  id SERIAL PRIMARY KEY,
  requester_id INTEGER NOT NULL REFERENCES tk_users(id) ON DELETE CASCADE,
  addressee_id INTEGER NOT NULL REFERENCES tk_users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (requester_id, addressee_id)
);

-- 강사가 공개한 자료. link_id = 0 이면 내 학생 전체, 아니면 해당 학생만
CREATE TABLE IF NOT EXISTS tk_releases (
  id SERIAL PRIMARY KEY,
  teacher_id INTEGER NOT NULL REFERENCES tk_users(id) ON DELETE CASCADE,
  link_id INTEGER NOT NULL DEFAULT 0,
  item_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (teacher_id, link_id, item_key)
);
CREATE INDEX IF NOT EXISTS tk_idx_releases_teacher ON tk_releases(teacher_id);

-- 연습/모의고사/단어 기록. data 는 JSON (문항별 자동 점수, 강사 점수, 받아쓰기, 발음 오류)
CREATE TABLE IF NOT EXISTS tk_attempts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES tk_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  part INTEGER NOT NULL DEFAULT 0,
  item_key TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  score REAL,
  est INTEGER,
  data TEXT NOT NULL DEFAULT '{}',
  feedback TEXT NOT NULL DEFAULT '',
  reviewed_by INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS tk_idx_attempts_user ON tk_attempts(user_id);

-- 파트별 답안 템플릿 / 전략 (강사 것은 shared=1 이면 내 학생에게 보임)
CREATE TABLE IF NOT EXISTS tk_templates (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES tk_users(id) ON DELETE CASCADE,
  part INTEGER NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  shared INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS tk_idx_templates_user ON tk_templates(user_id);

-- 학생 약점 단어 (강사가 추가 / 학생이 직접 추가)
CREATE TABLE IF NOT EXISTS tk_weak_words (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES tk_users(id) ON DELETE CASCADE,
  word TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  added_by INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS tk_idx_weak_student ON tk_weak_words(student_id);

-- Part 2 사진을 강사가 실제 사진 URL로 바꾸기
CREATE TABLE IF NOT EXISTS tk_overrides (
  teacher_id INTEGER NOT NULL REFERENCES tk_users(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL,
  image_url TEXT NOT NULL,
  PRIMARY KEY (teacher_id, item_key)
);

-- AI 튜터 대화 (본인만 볼 수 있음)
CREATE TABLE IF NOT EXISTS tk_chats (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES tk_users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'tutor',
  title TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS tk_idx_chats_user ON tk_chats(user_id);
CREATE TABLE IF NOT EXISTS tk_chat_messages (
  id SERIAL PRIMARY KEY,
  chat_id INTEGER NOT NULL REFERENCES tk_chats(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS tk_idx_chat_messages_chat ON tk_chat_messages(chat_id);
-- 하루 사용량 (대화를 지워도 줄지 않는다)
CREATE TABLE IF NOT EXISTS tk_chat_usage (
  user_id INTEGER NOT NULL REFERENCES tk_users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
`;

const SQLITE_SCHEMA = PG_SCHEMA
  .replace(/SERIAL PRIMARY KEY/g, 'INTEGER PRIMARY KEY AUTOINCREMENT')
  .replace(/TIMESTAMPTZ/g, 'TEXT');

// 최고 관리자 계정. 비밀번호는 평문 대신 bcrypt 해시로만 둔다 (ADMIN_PASSWORD 환경변수로 바꿀 수 있음).
// 처음 한 번만 만들어지고, 이후 관리자 화면에서 비밀번호를 바꾸면 그 값이 유지된다.
export const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'minjun0220';
const ADMIN_HASH = '$2a$12$qyg07FCXq3rvPpPu2UeXu.fefnZGnX3Kxe3FVICIQCqT6qQRQwQ5q';

// 기존 DB 에 새 컬럼 추가 + 관리자 계정 준비
//  - approved: 강사 가입 승인 여부 (기존 회원은 1 = 승인된 것으로 둔다)
//  - is_admin: 최고 관리자
async function migrate(q, hasColumn) {
  // 서버리스에서 동시에 여러 인스턴스가 시작돼도 안전하도록 실패는 무시하고 다시 확인한다
  for (const [col, def] of [['approved', 1], ['is_admin', 0]]) {
    if (!(await hasColumn(col))) await q.run(`ALTER TABLE tk_users ADD COLUMN ${col} INTEGER NOT NULL DEFAULT ${def}`).catch(() => {});
  }
  const admin = await q.get('SELECT * FROM tk_users WHERE lower(username) = lower(?)', ADMIN_USERNAME);
  const hash = process.env.ADMIN_PASSWORD ? await bcrypt.hash(process.env.ADMIN_PASSWORD, 10) : ADMIN_HASH;
  if (!admin) {
    await q.run("INSERT INTO tk_users (role, username, password_hash, name, approved, is_admin) VALUES ('teacher', ?, ?, ?, 1, 1) ON CONFLICT DO NOTHING", ADMIN_USERNAME, hash, '관리자');
  } else if (!admin.is_admin) {
    await q.run("UPDATE tk_users SET role = 'teacher', is_admin = 1, approved = 1, password_hash = ? WHERE id = ?", hash, admin.id);
  } else if (process.env.ADMIN_PASSWORD && !(await bcrypt.compare(process.env.ADMIN_PASSWORD, admin.password_hash))) {
    await q.run('UPDATE tk_users SET password_hash = ? WHERE id = ?', hash, admin.id);
  }
}

function toPg(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

async function makePg() {
  const { default: pg } = await import('pg');
  const local = /localhost|127\.0\.0\.1/.test(DATABASE_URL);
  const pool = new pg.Pool({
    connectionString: DATABASE_URL,
    ssl: local || /sslmode=disable/.test(DATABASE_URL) ? false : { rejectUnauthorized: false },
    max: 3,
  });
  const wrap = (client) => ({
    all: async (sql, ...p) => (await client.query(toPg(sql), p)).rows,
    get: async (sql, ...p) => (await client.query(toPg(sql), p)).rows[0],
    run: async (sql, ...p) => ({ changes: (await client.query(toPg(sql), p)).rowCount }),
  });
  await pool.query(PG_SCHEMA);
  await migrate(wrap(pool), async (c) => !!(await pool.query(
    "SELECT 1 FROM information_schema.columns WHERE table_name = 'tk_users' AND column_name = $1", [c])).rowCount);
  return {
    ...wrap(pool),
    kind: 'postgres',
    tx: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const r = await fn(wrap(client));
        await client.query('COMMIT');
        return r;
      } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
  };
}

async function makeSqlite() {
  const { DatabaseSync } = await import('node:sqlite');
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const raw = new DatabaseSync(path.join(DATA_DIR, 'tossking.db'));
  raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  raw.exec(SQLITE_SCHEMA);
  const q = {
    all: async (sql, ...p) => raw.prepare(sql).all(...p),
    get: async (sql, ...p) => raw.prepare(sql).get(...p),
    run: async (sql, ...p) => ({ changes: Number(raw.prepare(sql).run(...p).changes) }),
  };
  await migrate(q, async (c) => raw.prepare('PRAGMA table_info(tk_users)').all().some((r) => r.name === c));
  return {
    ...q,
    kind: 'sqlite',
    tx: async (fn) => {
      raw.exec('BEGIN');
      try {
        const r = await fn(q);
        raw.exec('COMMIT');
        return r;
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

let ready = null;
export function getDb() {
  if (!ready) {
    ready = (DATABASE_URL ? makePg() : makeSqlite()).catch((e) => {
      ready = null; // 다음 요청에서 다시 시도
      throw e;
    });
  }
  return ready;
}
