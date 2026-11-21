# Pathway 2028 — Final Architecture

This document describes the architecture **as implemented** in this repository.

## 1. Shape

A **modular monolith** (Doc 02 §1): one Next.js application deployed to Vercel (or any Node host), one Supabase project (Postgres + Auth + private Storage). No microservices.

```
Browser / installed PWA
   │  HTML (server components) + fetch /api/v1 (JSON)        service worker: offline shell, push
   ▼
Next.js (src/app)
   ├─ middleware.ts ............ session refresh, auth redirect, request IDs
   ├─ (app)/* pages ............ server-rendered with the user's RLS-scoped Supabase client
   ├─ api/v1/* ................. typed REST handlers (route() wrapper: auth → rate limit → zod → handler)
   ├─ api/internal/cron/* ...... CRON_SECRET-protected schedulers (hourly, daily) + job runner
   └─ api/health, api/unsubscribe
        │
        ▼
src/modules (domain — framework-free, unit-tested)
   eligibility · funding · matching · discovery · notifications · roadmap · applications · documents · assistant · catalogue · profile · personalization · jobs
        │
        ▼
Supabase Postgres (RLS on every table) · Supabase Storage (private "documents" bucket) · Supabase Auth
External (server-only adapters): Anthropic Claude API · Resend (email) · Web Push (VAPID) · official source sites (robots-respecting fetch)
```

## 2. Layers and boundaries

| Layer | Location | Rule |
|---|---|---|
| Presentation | `src/app/(app)`, `src/components` | Never holds secrets; mutations go through `/api/v1` |
| Application | `src/app/api/v1`, `src/lib/api` | Session user is the only owner; inputs validated with shared zod schemas (`src/lib/validation/schemas.ts`); standard envelopes `{data, meta}` / `{error:{code,message,field_errors,request_id}}` |
| Domain | `src/modules/*` | Pure functions where possible (eligibility, funding, scoring, digest, schedule, extraction, verification policy); persistence behind ports (e.g. `DiscoveryRepository`) |
| Data | `supabase/migrations` | Versioned SQL; RLS forced on every table; system columns not client-writable |
| Automation | `src/modules/jobs`, `src/modules/notifications/service.ts` | Idempotent jobs, retry with backoff, dead-letter state |

### Supabase clients
- `createUserClient()` — anon key + user cookies: **RLS applies**. Used by all pages and most handlers.
- `createServiceClient()` — service role, **server-only** (`import "server-only"`). Used only for: cron/job work, writing eligibility/match results keyed to the verified session user, assistant replies, signed storage URLs after an ownership check, audit events, admin operations after `has_role('admin')`.

## 3. Domain modules

| Module | Key exports | Notes |
|---|---|---|
| `eligibility/engine.ts` | `evaluateEligibility(rules, profileFacts, itemDates)` | Pass/Fail/Unknown/N/A per rule; outcome mapping; age on provider reference date; planned ≠ completed tests; broad "international" phrases never imply Kosovo eligibility |
| `funding/classify.ts` | `classifyFunding(coverageLines)` | Component-based; tuition-only can never be full ride; unknown fees block full-ride label |
| `matching/score.ts` | `scoreMatch()` | Relevance 0–100 with factors and gaps; ineligible capped at 15; explanation says "not a prediction" |
| `discovery/*` | `canonicalizeUrl`, `fingerprint`, `isAllowedByRobots`, `parseFeed`, `extractHtmlListings`, `extractClaims`, `decideVerification`, `detectChanges`, `ingestSource` | API/RSS/Atom first, HTML fallback; robots.txt before every fetch; 401/403/404 are permanent (no bypass) |
| `notifications/*` | `digestDue`, `buildDigest`, `renderDigestEmail`, `notify`, `generateDigestForUser`, `dispatchPending`, `runDeadlineReminders`, `runChangeNotifications` | DST-safe per-user schedule; idempotency key `digest:{user}:{localDate}:{template}`; quiet hours for push; bounded retries; HMAC unsubscribe |
| `assistant/*` | `retrieve`, `answer`, `enforceGrounding` | Retrieval over Postgres FTS + saved items; engine-computed eligibility passed to the model; structured output; citation post-validation |
| `roadmap/*` | `suggestRoadmap`, `suggestionsFor` | Derived from target intake, TOEFL status, activities and tracked deadlines |
| `applications/status.ts` | `canTransition`, `allowedNext`, `academicYearOf` | Server-validated status machine |
| `documents/validate.ts` | `sniffMatches`, `safeDisplayName` | Magic-byte validation |

## 4. Data model (implemented)

Migrations: `20261121000001_foundation.sql` (schema), `…02_rls.sql` (policies, grants, storage), `…03_reference_data.sql` (countries, fields, categories, disabled source registry, university identities).

Domains: identity & profile (`student_profiles`, `user_preferences`, `notification_preferences`, `education_records`, `profile_items`, `language_skills`, `degree_combination_preferences`, `user_roles`) · catalogue (`countries`, `fields_of_study`, `universities`, `campuses`, `academic_programs`, `program_languages`, `program_components`) · funding (`scholarships`, `scholarship_coverage`, `scholarship_program_links`) · opportunities (`opportunities`, `opportunity_categories`) · rules (`eligibility_rules` with exactly-one-parent CHECK) · trust (`sources`, `source_checks`, `ingestion_runs`, `source_evidence`, `verification_records`, `item_change_log`) · personalization (`eligibility_evaluations`, `match_results`, `saved_items`) · workflow (`applications`, `application_status_history`, `application_tasks`, `documents`, `application_documents`, `roadmap_milestones`) · engagement (`notifications`, `notification_deliveries`, `push_subscriptions`, `weekly_reports`, `assistant_conversations`, `assistant_messages`, `assistant_feedback`, `audit_events`) · operations (`jobs`, `rate_limits`).

A trigger on `auth.users` creates private default rows (profile, preferences with `Europe/Pristina` and US university exclusion, notification preferences, `student` role).

## 5. Security model

- RLS enabled **and forced** on every public table; all client grants revoked then re-granted minimally.
- Owner tables: `user_id = auth.uid()` for select/insert/update/delete (WITH CHECK prevents ownership transfer).
- Child tables (`application_tasks`, `application_documents`, `assistant_messages`, status history): EXISTS checks on the owning parent in both USING and WITH CHECK (prevents re-parenting).
- Read-only personal results (`eligibility_evaluations`, `match_results`, `weekly_reports`, `notifications`): clients can read; only `read_at` is client-writable.
- Catalogue: public read of non-rejected records; no client writes. Evidence `raw_payload`, ingestion runs, jobs, deliveries, audit events: not readable by students.
- Roles live in `user_roles`, checked via `SECURITY DEFINER has_role()`; never from client claims.
- Storage: private bucket; object keys `"{uid}/{uuid}.{ext}"` generated server-side; storage policies require the first path segment to equal `auth.uid()`; documents table CHECK enforces the same; downloads via 60-second signed URLs after an ownership query.
- Security headers (HSTS, frame deny, nosniff, referrer policy, permissions policy), no `X-Powered-By`, no production source maps, same-origin check on sign-out, POST-only unsubscribe.

## 6. Scheduling

| Endpoint | Cadence | Work |
|---|---|---|
| `/api/internal/cron/hourly` | hourly | per-user Sunday digest when due in the user's timezone; change notifications; enqueue due sources; run ≤5 jobs; dispatch deliveries |
| `/api/internal/cron/daily` | daily | expire past-deadline records (with verification records); deadline reminders at 14/7/2 days; dispatch |
| `/api/internal/jobs/run` | on demand | drain the job queue |

Triggered by Vercel Cron (`vercel.json`) or the free GitHub Actions scheduler (`.github/workflows/scheduler.yml`). All require `Authorization: Bearer $CRON_SECRET` (constant-time compare). The digest never depends on a browser being open.

## 7. AI assistant

`POST /api/v1/assistant/conversations/{id}/messages` → retrieve records (FTS + saved items), compute eligibility with the rule engine, send profile context + records (marked as untrusted data) to Claude (`claude-opus-5-5`, adaptive thinking, `effort: medium`, server-side refusal fallback `fallbacks: "default"`, structured output via `betaZodOutputFormat`) → `enforceGrounding()` drops citations not in the retrieved set and caps confidence → reply stored server-side (clients cannot insert assistant messages). No tools capable of external actions are exposed to the model.

## 8. Observability

Structured JSON logs (`src/lib/logger.ts`) with key-based redaction (tokens, emails, content, DOB…), request IDs from middleware, per-request latency, cron results, delivery failures and job failures. `/api/health` reports app/database status without configuration details. Admin page shows source health, ingestion runs and dead-letter jobs. External error tracking (e.g. Sentry) is not wired — see report.
