# Technical Decisions (ADR log)

| ID | Decision | Alternatives considered | Reason |
|---|---|---|---|
| TD-01 | Next.js 15 App Router + TypeScript strict + Tailwind 3 | Remix, SvelteKit | Specified by Docs 01/02/12; server components keep data access server-side |
| TD-02 | Supabase (Postgres, Auth with email magic link + password, private Storage) | Self-hosted Postgres + custom auth | Specified; RLS is native; `supabase start` gives a full local stack |
| TD-03 | Data access from pages through the user-scoped client (RLS), mutations through `/api/v1` | Server actions | Matches Doc 05's versioned REST contract; one validation path for UI and future clients |
| TD-04 | Shared zod schemas with `.strict()` | Ad-hoc validation | Unknown keys (e.g. `user_id`, `profile_version`) are rejected before reaching the DB |
| TD-05 | Postgres job queue (`jobs` + `claim_jobs()` with `SKIP LOCKED`) | Inngest, QStash, Trigger.dev | No paid dependency; durable, idempotent (`idempotency_key unique`), observable; swappable later |
| TD-06 | Postgres fixed-window rate limiter | Upstash Redis | No extra service for a single-user launch; atomic upsert |
| TD-07 | Verification policy `official-auto-v1` (see audit C-04) | Manual only | Automation without overstating certainty; full audit trail |
| TD-08 | Unified 6-value eligibility outcome and 8-value verification status | Pick one document | Superset preserves every documented state |
| TD-09 | `Europe/Pristina` stored as user-facing value, resolved to `Europe/Belgrade` | Change the default | IANA has no `Europe/Pristina`; alias keeps product language |
| TD-10 | Deterministic claim extraction (regex) for feeds; AI extraction not used in ingestion | LLM extraction | Cheap, testable, never hallucinates values; AI-assisted extraction is a documented next step |
| TD-11 | 29 Feb birthdays reached on 1 Mar in non-leap years | 28 Feb | Common legal convention; providers with other rules modeled via fixed reference dates |
| TD-12 | Explicit nullable FKs + `num_nonnulls()` CHECK for user-facing polymorphic links | Single polymorphic column | Doc 04 §3 preference; referential integrity |
| TD-13 | Claude `claude-opus-5-5`, adaptive thinking, `effort: medium`, structured output, server-side refusal fallback | Free-form text | Structured contract (Doc 08 §4) and post-validation of citations |
| TD-14 | ESLint `no-explicit-any` as warning | Strict error | DB row types require `supabase gen types` against a live project; generate types and re-enable as error |
| TD-15 | PGlite for migration/RLS tests | Docker Postgres | Docker daemon unavailable; PGlite is real Postgres 16 (WASM), runs in CI without services |
| TD-16 | Email via Resend HTTP API with a console adapter | SMTP, SES | Simple transactional API; console mode keeps development free of external sends |
| TD-17 | GitHub Actions scheduler alongside `vercel.json` crons | Vercel Pro | Hourly scheduling without paid plan |
| TD-18 | Minimal safe Markdown renderer for assistant replies (no HTML) | `react-markdown` | Avoids injection surface; small dependency footprint |
| TD-19 | Seed data limited to real identity facts (countries, fields, categories, official source registry disabled until terms review, 15 real universities with name/city/website only) | Rich sample data | Brief forbids fake production data; no unverifiable claims seeded |
| TD-20 | Initial student profile as config prefill (`src/config/initial-profile.ts`, `POST /auth/profile/initialize`) | Hardcode in logic / migration | Brief: initial profile is configuration, fully editable, other users start empty |
