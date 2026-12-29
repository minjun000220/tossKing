// 빌드된 안경 앱 화면(../app/dist)을 내준다. 비밀 정보가 없는 정적 파일이라 암호를 묻지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../app/dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };

export function serveApp(req, res) {
  if (req.method !== 'GET') return false;
  let name;
  try { name = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return false; }
  if (name === '/') name = '/index.html';
  const file = path.join(ROOT, name);
  const type = TYPES[path.extname(file)];
  if (!type || !file.startsWith(ROOT + path.sep) || !fs.existsSync(file)) return false;
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': name === '/index.html' ? 'no-store' : 'max-age=3600', 'Referrer-Policy': 'no-referrer' });
  fs.createReadStream(file).pipe(res);
  return true;
}
