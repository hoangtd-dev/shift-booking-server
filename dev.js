// Chạy local: bọc các hàm trong api/ như Vercel, không cần đăng nhập Vercel CLI.
import http from 'node:http';
import { readdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

try { process.loadEnvFile('.env'); } catch { /* chưa có .env */ }
const dir = join(import.meta.dirname, 'api');
const handlers = {};
for (const f of await readdir(dir)) handlers[`/api/${f.replace('.js', '')}`] = (await import(pathToFileURL(join(dir, f)))).default;

http.createServer((req, res) => {
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)); };
  const handler = handlers[new URL(req.url, 'http://x').pathname];
  if (!handler) return res.status(404).json({ error: 'Not found' });
  handler(req, res);
}).listen(process.env.PORT || 3001, () => console.log(`API on :${process.env.PORT || 3001}`));
