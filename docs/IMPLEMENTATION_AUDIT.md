# Pathway 2028 — Implementation Audit

**Date:** 21 November 2026 · **Scope:** all 12 documents in `Documentation/` (plain-text extracts in `docs/source/`).

## 1. Document summaries

| # | Document | Key requirements extracted | Decisions that affect other documents |
|---|---|---|---|
| 01 | Project Scope | Bilingual mobile-first PWA; global university discovery excl. US; full ride → full tuition → partial; opportunity categories (FLEX, UWC, Erasmus+…); eligibility statuses (5); application statuses (10); 4-phase roadmap to Fall 2028; Sunday recap (Europe/Pristina); multi-user ready; stack Next.js/TS/Tailwind/Supabase/Vercel | Introduces the 5-level eligibility scale and the "Verified/Unverified/Needs Review/Expired/Updated" set; says automatic verification needs no manual approval per item |
| 02 | System Architecture | Modular monolith; API/RSS first, permitted crawling fallback; field-level evidence; verification record contents; rule-based eligibility (Pass/Fail/Unknown/N/A) separate from matching; AI orchestrator with constrained capabilities; durable jobs; RLS; observability | Job provider left open ("select after spike"); full-text first, vector later |
| 03 | UI/UX Specification | Sidebar (desktop) + bottom nav Home/Explore/Saved/Assistant/Profile (mobile); page specs for 11 areas; reusable trust components (funding, verification, eligibility badges, source panel, deadline indicator, match explanation); WCAG 2.2 AA; URL-persisted filters; route map | Adds "Saved" as a mobile primary destination; requires degree-structure labels (formal / selectable / electives / not confirmed) |
| 04 | Database Schema | ~35 tables across 8 domains; enums; integrity rules (timestamptz, numeric money, nullable unknowns); indexes; RLS categories; M1–M7 migration order; test list | Eligibility outcome = 4 values; verification status = 5 values; polymorphic references via explicit FKs + CHECK preferred |
| 05 | API Specification | `/api/v1` REST, envelopes, error codes, pagination (≤100), endpoint catalogue (~70 routes), idempotency keys, rate limits, background events | Uses `item_type/item_id` style; `POST /auth/profile/initialize` |
| 06 | Development Roadmap | R0–R7 milestones, acceptance gates, P0/P1/P2 backlog, sprint order | Places Albanian/English UI at **P1**, Sunday email digest at **P0** |
| 07 | Database Security & RLS | Data classes; `auth.uid()` ownership; parent-child policies; storage key pattern `uid/uuid.ext`; roles from protected table; security test matrix | Child records protected by EXISTS on parent |
| 08 | AI Assistant | Grounded, bilingual; response contract (`answer_text, language, citations[], confidence_label, known_unknowns[], suggested_next_steps[], related_item_ids[]`); 4 confidence labels; no autonomous external actions; authenticity rules for essays | Age on provider reference date; ask before saving profile facts |
| 09 | Discovery & Verification Engine | Source registry fields; pipeline stages; normalized schema incl. `date_precision`, `age_reference_date`; dedupe (no title-only merge, annual cycles separate); 7 verification statuses; eligibility atomic rules; component-level funding | Verification statuses: discovered, needs_review, verified, rejected, expired, archived, source_unavailable; **automatic "verified" only if policy explicitly permits with full audit trail** |
| 10 | Notification & Weekly Digest | Email baseline, optional push, in-app; digest contents (7/14/30-day deadlines); idempotency key user+period+template; DST-safe scheduling; preview + test-send; quiet hours; unsubscribe; SPF/DKIM/DMARC | User can change digest day/time/timezone |
| 11 | Testing & QA | Unit/integration/contract/E2E/a11y/security levels; 10 critical scenarios; fixtures; 100 % coverage of age/eligibility/funding rules; severity levels; release sign-off | Freeze time in tests |
| 12 | Deployment & DevOps | Vercel + Supabase; local/preview/staging/production; `.env.example`; CI steps; secured cron endpoints; idempotent jobs; monitoring; backups & restore drills; runbooks | `CRON_SECRET` bearer for cron routes |

## 2. Contradictions found

| ID | Contradiction | Documents | Severity |
|---|---|---|---|
| C-01 | **`Europe/Pristina` is not a valid IANA time-zone identifier.** Every document uses it as the default; `Intl`/Postgres reject it (found by our tests: `RangeError: Invalid time zone specified: Europe/Pristina`). Kosovo follows `Europe/Belgrade` rules. | 01, 02, 04, 05, 10 | High — would break every scheduled digest |
| C-02 | Eligibility outcomes: 5 values (Eligible, Likely, Potentially, Not Eligible, Insufficient) vs 4 values (eligible, ineligible, needs_review, insufficient_data) vs Doc 09 (eligible, ineligible, insufficient_data, needs_review). UI spec uses the 5-level labels. | 01, 02, 03 vs 04, 05, 09 | Medium |
| C-03 | Verification statuses: 5 (verified, unverified, needs_review, expired, updated) vs 7 (discovered, needs_review, verified, rejected, expired, archived, source_unavailable). | 01, 02, 04 vs 09 | Medium |
| C-04 | Automatic verification: Doc 01 "does not require manual approval for every opportunity" vs Doc 09 "must not label a record verified unless the policy explicitly permits that process and its audit trail is complete". | 01 vs 09 | High (trust) |
| C-05 | Localization priority: Doc 06 puts Albanian/English UI at P1, but Docs 01/03 and the brief require it throughout the core experience. | 06 vs 01, 03 | Low |
| C-06 | Application status `withdrawn` exists in Docs 04/05 but not in Doc 01/03 status lists. | 04, 05 vs 01, 03 | Low |
| C-07 | Notification channel priority: Doc 01 lists push first, email as fallback; Doc 10 makes email the reliable baseline and push optional. | 01 vs 10 | Low |
| C-08 | Polymorphic references: Doc 04 §3 prefers explicit FKs + CHECK; Doc 05/07 examples use `item_type + item_id`. | 04 vs 05, 07 | Low |
| C-09 | Scheduled jobs: Doc 12 recommends Vercel cron; Vercel's free (Hobby) plan allows only daily crons, while the Sunday digest per user timezone and change alerts need hourly execution. | 12 vs 10 | Medium (cost) |
| C-10 | Roadmap phases in Doc 01 are hardcoded to calendar dates (Nov 2026 – Fall 2028) while the brief requires an editable intake. | 01 vs brief | Low |

## 3. Missing requirements / gaps

| ID | Gap | Resolution |
|---|---|---|
| G-01 | No document defines how an admin/verifier role is first granted. | `ADMIN_EMAILS` server env grants `admin` on first sign-in (server-side, audited). |
| G-02 | No API for manual, evidence-backed catalogue entry (needed because seeded records may not contain unverified claims). | `POST /api/v1/admin/catalogue/{type}`: requires official evidence excerpts; records start `needs_review`. |
| G-03 | No durable-queue implementation chosen. | Postgres `jobs` table + `claim_jobs()` (`FOR UPDATE SKIP LOCKED`), bounded retries, dead state. |
| G-04 | Rate limiting store unspecified. | Postgres `rate_limit_hit()` fixed-window function (no extra service). |
| G-05 | No unsubscribe mechanism defined. | HMAC-signed stateless tokens; POST-only endpoint + RFC 8058 one-click header. |
| G-06 | Server-side file-content validation unspecified beyond "don't trust MIME". | Magic-byte sniffing on confirm; mismatches are deleted and audited. |
| G-07 | No rule for 29 February birthdays. | Birthday reached on 1 March in non-leap years; providers using another rule are modeled with a fixed reference date. |
| G-08 | Degree-combination preference storage not modeled (Doc 04 mentions it only as a "search preference"). | `degree_combination_preferences` table, compared against evidenced `program_components`. |
| G-09 | Assistant citations could be fabricated by the model. | Post-validation drops any citation whose record/URL was not retrieved; confidence label is capped. |
| G-10 | Malware scanning ("consider") not specified. | Not implemented; documented as an outstanding item. |

## 4. Technical decisions requiring resolution → resolutions

| Decision | Options | Selected | Reasoning |
|---|---|---|---|
| Time zone (C-01) | Replace default with `Europe/Belgrade`; keep `Europe/Pristina` as an alias | **Alias**: store/display `Europe/Pristina`, resolve to `Europe/Belgrade` in `resolveTimeZone()` | Keeps the documented product default while guaranteeing correct DST behavior |
| Eligibility outcomes (C-02) | 4-level DB set; 5-level UI set | **Union of 6**: `eligible, likely_eligible, potentially_eligible, ineligible, insufficient_data, needs_review` with deterministic mapping in `engine.ts` | Preserves the UI's nuance and Doc 09's `needs_review` for conflicting sources; Unknown never maps to eligible |
| Verification statuses (C-03) | 5 or 7 | **8**: `discovered, unverified, needs_review, verified, updated, expired, rejected, source_unavailable` (archived = `status='archived'` column) | Superset; every document's state is representable |
| Auto-verification (C-04) | Manual only; auto for any official domain; explicit policy | **Policy `official-auto-v1`**: automatic `verified` only when evidence comes from an official source *on the official domain* and covers every required claim (deadline + eligibility for feed items); otherwise `needs_review`/`unverified`. Every decision writes a `verification_records` row (policy, method, claims, reason, supersedes) | Satisfies Doc 01's automation goal and Doc 09's audit requirement; third-party-only evidence can never verify |
| Localization (C-05) | P1 later | **Implemented now** across navigation, forms, states, digest and assistant | Brief requires it throughout |
| Channels (C-07) | Push-first | **Email baseline, push optional, in-app always** (Doc 10) | Push permission can be denied; digest must not depend on it |
| References (C-08) | Polymorphic vs FKs | **Explicit nullable FKs + `num_nonnulls()` CHECK** for user-facing links (saved items, applications, eligibility rules); `item_kind + item_id` only for append-only logs (evidence, verification, change log, evaluations) | Referential integrity where users write; flexible logs where history must survive |
| Scheduler (C-09) | Vercel Pro hourly; Supabase pg_cron; GitHub Actions | **Vercel cron config included + free GitHub Actions hourly scheduler** (both call the same `CRON_SECRET`-protected endpoints) | No paid service required; provider-agnostic |
| Roadmap dates (C-10) | Hardcoded | **Computed from the profile's target intake/year**; suggestions are accepted/dismissed by the user | Adapts if the intake changes |

## 5. Final agreed implementation architecture

Modular monolith: Next.js 15 App Router (TypeScript strict) + Supabase (Postgres, Auth, private Storage). Pure domain modules in `src/modules/*` (eligibility, funding, matching, discovery, notifications, roadmap, assistant) with no framework imports, used by `/api/v1` route handlers, server-rendered pages and cron workers. RLS is the final boundary; route handlers authorize first. Background work runs through secured cron endpoints and a Postgres job queue. Full detail: [FINAL_ARCHITECTURE.md](FINAL_ARCHITECTURE.md).

## 6. Implementation risks

| Risk | Impact | Mitigation |
|---|---|---|
| Real sources block automated access or change layout | No new listings | Sources disabled until terms reviewed; robots.txt enforced; auto-disable after 5 failures; manual evidence-backed entry path |
| Feed snippets rarely contain eligibility detail | Most auto-discovered items stay `needs_review` | Intentional: never overstate certainty; review queue in Admin |
| No live database during this build session | API/page flows not executed end-to-end against Supabase | Migrations + RLS executed on real Postgres (PGlite); end-to-end run is the first manual step (see FINAL_PROJECT_REPORT) |
| LLM cost/latency | Assistant usage cost | Rate limit (20 / 10 min), prompt caching of the static system prompt, `effort: medium` |
| Minor's personal data sent to an AI provider | Privacy | Only fields needed for guidance; disclosed on the Privacy page; no documents sent |
| Vercel Hobby cron limits | Missed hourly runs | GitHub Actions scheduler alternative |

## 7. Prioritized corrections applied

1. C-01 time-zone alias (blocking for digests) — **done**, tested across DST transitions.
2. C-04 verification policy with audit trail — **done**, tested (third-party-only ⇒ never verified).
3. C-02/C-03 unified enums — **done** (`src/modules/shared/enums.ts`, migration enums).
4. Column-level privilege fix found during RLS testing: a table-level `GRANT UPDATE` overrides column `REVOKE`s in Postgres, so clients could have written `profile_version`; replaced with an explicit column allow-list — **done**, regression-tested.
5. G-01…G-09 — **done**; G-10 (malware scanning) — **outstanding**.
