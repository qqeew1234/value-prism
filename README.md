# Value Prism

Global Developed-Market Value ETF Intelligence Terminal deployed on **Cloudflare Workers + D1 (SQLite + FTS5) + KV**.

Strictly scoped to the 23 MSCI World Developed Markets allowlist and 7 anchor global value ETFs (`IWVL`, `XDEV`, `EFV`, `VLUE`, `VTV`, `DFIV`, `AVDV`).

## Quick Start

```bash
npm install
npm run db:migrate:local
npm run dev
```

Open `http://localhost:5173`.

> **Note:** Outbound Google Gemini API calls are **disabled by default** (`GEMINI_ENABLED=false` in `wrangler.jsonc`). Copy `.env.example` to `.dev.vars` and set `GEMINI_ENABLED=true` + `GEMINI_API_KEY=...` when ready to enable live Gemini inference.

## Scripts

- `npm run dev` — Run Vite + Cloudflare Worker (`workerd` + local D1/KV)
- `npm run typecheck` — Strict TypeScript check (`tsc --noEmit`)
- `npm run lint` — ESLint check across `src` and `tests`
- `npm test` — Vitest unit, integration, and static compliance audit suite
- `npm run test:e2e` — Playwright E2E test suite against `http://localhost:5173`
- `npm run build` — Production Cloudflare Workers + Workers Static Assets build
- `npm run db:migrate:local` — Apply D1 migrations (`migrations/0001~0004.sql`) locally

## Documentation

- [docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md) — Full architecture, compliance rules, Gemini activation guide, and Cloudflare production deployment steps
- [AGENTS.md](./AGENTS.md) — Repository domain & engineering guardrails
