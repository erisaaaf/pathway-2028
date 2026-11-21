# Pathway 2028 — Final Project Report (session 1)

**Date:** 21 November 2026 · **State:** runnable, builds cleanly, all automated tests pass. Not deployed.

## 1. Summary
Starting from 12 specification documents and an empty directory, this session produced a working Next.js + Supabase application (~8,000 lines of TypeScript, 3 SQL migrations), 87 passing automated tests, and the required audit/architecture/deployment documents. The core business logic (eligibility, funding classification, verification policy, discovery pipeline, digest scheduling) is fully implemented and tested. The full UI and API are implemented and compile, but **have not yet been exercised end-to-end against a live Supabase instance** because no Supabase project or running Docker daemon was available. That is the first thing to do next (§9).

## 2. Completed features
- **Foundation:** env validation (503 + setup page when unconfigured), structured redacted logging, request IDs, error envelope, rate limiting, idempotency keys, security headers, CSRF origin checks, PWA (manifest, icons, service worker with offline page and push).
- **Auth:** Supabase magic link + password, callback, sign-out, protected routes, private defaults on signup.
- **Profile:** every field the brief lists (personal, citizenship/residence, education, grade, graduation, intake, languages/TOEFL with planned vs completed, degree combinations, activities/projects/awards/certificates, skills), completion %, gap analysis, one-time **initial configuration prefill** (editable; not hardcoded logic).
- **University discovery:** search + filters (country, field, English-taught, scholarships), US excluded by editable preference, detail pages, program pages with major/minor/double major/concentration/specialization/track/elective labels and *formally offered / individually selectable / electives only / not confirmed* states, preferred-combination check against evidence only, Dream/Target/Realistic/Undecided categorization, program comparison.
- **Scholarships:** component-level coverage (tuition, fees, accommodation, meals, stipend, travel, insurance, books), strict classification (full ride ≠ full tuition), unknown shown as unconfirmed, full-ride-first ordering, comparison table.
- **Opportunities:** worldwide catalogue (US allowed), category/country/format/funding/age/verification filters, recurring-cycle warnings.
- **Discovery engine:** source registry with terms-review gate, robots.txt evaluation before every fetch, RSS/Atom + HTML fallback, normalization, canonical URL + cycle-aware fingerprint dedupe, change detection with old/new values, field-level evidence, verification decisions with audit trail, run logs, source health, auto-disable, durable job queue, expiry job, admin review queue and evidence-backed manual entry.
- **Eligibility & matching:** transparent rule engine (PASS/FAIL/UNKNOWN/NOT_APPLICABLE; age on provider reference date; Kosovo not inferred from “international”), separate relevance score with reasons and gaps.
- **Applications & documents:** tracker grouped by academic year, validated status transitions, tasks, notes, essay drafts, status history, linked documents; private document vault with server-generated keys, signed uploads, magic-byte validation, 60-second signed downloads.
- **Roadmap:** four phases, milestones derived from target intake/deadlines/profile, accept/dismiss suggestions, complete/postpone/delete, progress.
- **AI assistant:** bilingual, profile-aware, retrieval-grounded, engine-computed eligibility, structured response contract, citation post-validation, confidence labels, facts vs recommendations, known unknowns, never auto-saves profile facts, cannot take external actions.
- **Notifications:** Sunday recap per user timezone (DST-safe, idempotent), preview + test-send, bilingual escaped email, in-app inbox, email/push delivery with retries, quiet hours, suppression, unsubscribe (POST + one-click header), deadline reminders, change alerts.
- **Privacy:** data export (JSON), permanent account deletion (files then cascade), audit events, privacy explanation page.
- **Ops:** CI workflow, Vercel cron config, free GitHub Actions scheduler, health endpoint, deployment/backup/runbook documentation.
- **Languages:** English and Albanian throughout UI, validation surfaces, digest and assistant.

## 3. Incomplete features
| Feature | State | What remains |
|---|---|---|
| End-to-end run against Supabase | Not executed | Start Docker → `npm run db:start` → smoke checklist (`DEPLOYMENT.md §6`) |
| Browser E2E tests (Playwright) and automated accessibility audit | Not written | Add after first live run |
| Live catalogue content | Empty by design | Sources are seeded **disabled** pending terms review; universities seeded with identity facts only; programs/scholarships/opportunities arrive via enabled sources or evidence-backed admin entry |
| AI-assisted extraction during ingestion | Not implemented | Deterministic extraction is used; optional LLM extraction can reuse the structured-output pattern |
| Malware scanning of uploads | Not implemented | Magic-byte validation only |
| External error tracking (Sentry) | Not wired | Logs + health endpoint only |
| Generated DB types | Not generated | `supabase gen types` needs a live DB; `no-explicit-any` is a warning until then |
| OpenAPI document | Not generated | Contracts live in zod schemas and route handlers |
| Calendar export, saved searches | Not implemented | P2 in Doc 06 |

## 4. Test results (all passing)
| Suite | Result |
|---|---|
| Unit (`npm test`) | **61 / 61 passed** — eligibility (15), funding (6), discovery & verification (15), notifications/matching/roadmap (12), workflow/validation/grounding/rendering (10), geographic policy (3) |
| Database (`npm run test:db`, real Postgres via PGlite) | **26 / 26 passed** — signup defaults; User B cannot read 10 private tables of User A; cannot update/delete/insert-as/transfer ownership/re-parent tasks/link foreign documents/post into another conversation; clients cannot forge assistant messages, grant roles, write sources/verification, read jobs or raw payloads, change system columns, or write eligibility results; storage folder isolation; private bucket; dedupe uniqueness; rate limiter; job claiming |
| Type check | clean |
| Production build | clean (no warnings other than `any` lint warnings) |
| Client-bundle secret scan | clean |
| Smoke (no DB) | `/`→`/setup`, health 503 “unconfigured”, security headers, request IDs, cron 503 when unconfigured |

Required realistic cases covered: Kosovo student → global opportunity (eligible); too young for program (fails at program start date); tuition-only scholarship (full tuition, not full ride); missing age reference (Unknown, potentially eligible); changed deadline (logged old/new, status → updated, users notified); two users isolation (RLS); duplicate from different sources (merged by canonical URL, tracking params stripped).

## 5. Known bugs / risks
- Search combines several PostgREST `or=` filters (age + active deadline). PostgREST ANDs repeated parameters, but this must be confirmed on the first live run.
- Post-filters for “English-taught”, “field” and “scholarships” in university search operate on the fetched page, so totals with those filters are per page.
- HTML-fallback extraction is heuristic (anchor text keywords); expect noise until per-source parsers are added.
- `personalize()` runs on each detail page view and writes evaluation rows; fine for one user, should move to cached reads at scale.
- Found and fixed during this session: invalid `Europe/Pristina` zone; column-REVOKE privilege hole; `web-push` import that would have crashed push at runtime; server→client function props.

## 6. Security status
RLS forced on every table with least-privilege grants; ownership from `auth.uid()` only; roles from a protected table; child-record EXISTS policies; private storage with folder policies; signed short-lived URLs; strict zod schemas rejecting unknown fields; parameterized queries and allow-listed sorts; rate limits on auth-sensitive, AI, upload, search and recalculation endpoints; CSRF origin checks; security headers; no secrets in client bundles; audit events; POST-only unsubscribe with HMAC tokens; assistant treats retrieved content as untrusted and cannot act externally. Outstanding: malware scanning, Sentry, a formal penetration test, and a privacy/child-data legal review before onboarding other minors.

## 7. Deployment status
**Not deployed** (per your instruction). Deployment-ready artifacts: migrations, `.env.example`, `vercel.json`, CI and scheduler workflows, `docs/DEPLOYMENT.md`.

## 8. Required external credentials (owner)
| Credential | Needed for | Required? |
|---|---|---|
| Supabase project URL, anon key, service-role key | Everything | Yes |
| `CRON_SECRET`, `UNSUBSCRIBE_SECRET` (self-generated) | Jobs, unsubscribe | Yes |
| Vercel account (or any Node host) | Hosting | Yes for production |
| `ANTHROPIC_API_KEY` | AI assistant (billed per use) | Optional |
| Resend API key + verified domain (SPF/DKIM/DMARC) | Real email | Optional (console otherwise) |
| VAPID key pair | Web push | Optional |
| GitHub repo secrets `APP_URL`, `CRON_SECRET` | Free hourly scheduler | Optional |
| Custom domain | Production URL | Optional |

## 9. Outstanding manual tasks
1. Start Docker Desktop, run `npm run db:start`, fill `.env.local`, `npm run dev`, complete the smoke checklist.
2. For each seeded source: read its terms and robots.txt, set the exact feed/listing URL, mark terms permitted, enable.
3. Add the first real programs/scholarships/opportunities through Admin with official evidence, then verify them.
4. `git init` and push to a private repository so CI runs.
5. Decide on production accounts (Supabase, Vercel, Resend, Anthropic) — none were created.
6. Legal/privacy review before inviting any other student (Doc 07 §9).

## 10. Recommended next steps
1. Live run + fix pass; generate DB types; make `no-explicit-any` an error.
2. Playwright E2E suite for the P0 journeys and an axe accessibility pass, both in CI.
3. Per-source parsers (API/RSS where providers offer them) and optional AI-assisted extraction with the same evidence/verification rules.
4. Sentry with PII scrubbing; alerting on `cron_failed`/dead jobs/digest gaps.
5. Upload malware scanning (e.g. ClamAV worker) before downloads.
6. Saved searches, calendar (ICS) export, richer comparison views (Doc 06 P2).
