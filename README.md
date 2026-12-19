# NomiNull

Personal and family finance ledger. Web PWA (`web/`, React + Vite) with a NestJS + Prisma + PostgreSQL API (`api/`).

## Local development

```sh
docker compose up -d db                       # PostgreSQL on 127.0.0.1:5432
cd api && cp .env.example .env                # set JWT_SECRET (openssl rand -hex 32)
npm install && npx prisma migrate deploy && npm run dev    # API on :3000
cd ../web && npm install && npm run dev       # app on :5173, proxies /api to :3000
```

The first account to register creates the household. Later accounts need the household invite code
(shown under Family Split & Vaults) unless `ALLOW_SIGNUP=true`.

## Tests

```sh
cd api && npm test      # needs the db container; uses a separate nominull_test schema
```

## Production (self-hosted)

```sh
export JWT_SECRET=$(openssl rand -hex 32) POSTGRES_PASSWORD=...
docker compose --profile prod up -d --build   # web on :8080, serves the app and proxies /api
```

Put an HTTPS reverse proxy in front of port 8080 and set `COOKIE_SECURE=true`. The PWA can only be
installed over HTTPS.

## Nomimin (AI)

Set `AI_API_KEY` (a Google Gemini key by default), and optionally `AI_BASE_URL` and `AI_MODEL`, on the API server. Any OpenAI-compatible
chat completions API works. Without a key, Nomimin answers with built-in keyword rules. The key never
reaches the browser.
