import { get, put } from '@vercel/blob';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/* Mỗi khóa dữ liệu là một file JSON trong Vercel Blob (private).
   Chưa có BLOB_READ_WRITE_TOKEN / BLOB_STORE_ID (chạy local) thì ghi vào thư mục .data/ để thử. */
const useBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID); // store mới: BLOB_STORE_ID + OIDC, không cần token
const LOCAL = join(process.cwd(), '.data');
const path = (name) => `roster/${name}.json`;

export async function readJson(name, fallback) {
  if (!useBlob) {
    try { return JSON.parse(await readFile(join(LOCAL, `${name}.json`), 'utf8')); } catch { return fallback; }
  }
  const blob = await get(path(name), { access: 'private', useCache: false });
  if (!blob || blob.statusCode !== 200) return fallback;
  return JSON.parse(await new Response(blob.stream).text());
}

export async function writeJson(name, value) {
  const body = JSON.stringify(value);
  if (!useBlob) {
    await mkdir(LOCAL, { recursive: true });
    return writeFile(join(LOCAL, `${name}.json`), body);
  }
  await put(path(name), body, {
    access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60,
  });
}
