# Roster server

Vercel Functions: `POST /api/login`, `GET|PUT /api/data`, `GET|PUT /api/settings`, `/api/users` (chỉ superadmin), `GET|POST|DELETE /api/tickets`, `/api/overtime` (admin; staff chỉ đọc).
Dữ liệu là file JSON trong Vercel Blob (private); không có `BLOB_READ_WRITE_TOKEN` thì ghi vào `.data/`.

## Local
```
cp .env.example .env   # điền SUPERADMIN_PASSWORD, JWT_SECRET
npm install && npm run dev   # :3001
```

## Deploy
Project Vercel riêng, gắn Blob store (private), đặt env như `.env.example`. `CLIENT_ORIGIN` = URL của client.
