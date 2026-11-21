# Pathway 2028

Study-abroad discovery and planning platform: English-taught university programs (worldwide, US excluded by default), scholarships with component-level funding, worldwide pre-university opportunities, transparent eligibility checks, application tracking, a private document vault, a personal roadmap to Fall 2028, a grounded bilingual AI assistant, and a Sunday recap. English and Albanian.

## Quick start
```bash
npm install
npm run db:start            # requires Docker Desktop running
cp .env.example .env.local  # paste keys printed by db:start
npm run dev                 # http://localhost:3000
```
Without configuration the app shows a setup page at `/setup`.

## Scripts
| Script | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm test` | Unit tests (business rules) |
| `npm run test:db` | Migrations + RLS tests on real Postgres (PGlite, no Docker) |
| `npm run typecheck` / `lint` | Static checks |

## Layout
```
src/app            pages (app)/*, API api/v1/*, cron api/internal/*
src/modules        domain logic: eligibility, funding, matching, discovery, notifications, roadmap, assistant, …
src/lib            env, logging, Supabase clients, API helpers, i18n, validation
supabase/migrations schema, RLS, reference data
tests/unit, tests/db
docs/              audit, architecture, decisions, status, deployment, final report
Documentation/     original specifications
```

## Documentation
- [Implementation audit](docs/IMPLEMENTATION_AUDIT.md) · [Final architecture](docs/FINAL_ARCHITECTURE.md) · [Technical decisions](docs/TECHNICAL_DECISIONS.md)
- [Implementation status](docs/IMPLEMENTATION_STATUS.md) · [Deployment](docs/DEPLOYMENT.md) · [Final report](docs/FINAL_PROJECT_REPORT.md)
