# Implementation Status & Checklist

Legend: ✅ implemented and covered by passing automated tests · 🟢 implemented, builds/typechecks, not yet exercised end-to-end against a live Supabase project · 🟡 partial · ⬜ not started

> Why 🟢 instead of ✅ for many features: no Supabase project or Docker daemon was available in this session, so pages and API handlers were compiled, type-checked and smoke-tested (setup redirect, health, cron auth, security headers) but not driven through a live database. The SQL (schema, RLS, triggers, functions) **was** executed against real Postgres in tests.

## Production — 21 Nov 2026
Deployed to https://pathway-2028-zeta.vercel.app (Vercel Hobby + Supabase Free). Verified: health/DB ok, auth redirects, cron auth (401/401/200), security headers, real ingestion (Erasmus+ 3 + CMEPIUS 2 records, all needs_review, 0 auto-verified), schema/RLS (46 tables, 0 without RLS), no dev data. Browser E2E 16/16 locally incl. WCAG 2.2 AA axe. Pending owner actions: Resend key (email), first sign-in, optional GitHub scheduler secrets. AI assistant off by owner decision.

## Local integration run — 21 Nov 2026
Local Supabase (Docker) started, 3 migrations applied, schema verified (46 tables, 0 without RLS, 86 policies, private bucket, sources disabled). `npm run test:acceptance`: **59/59 passed** against the running app, covering all 15 pages, profile init/edit, timezone handling, US exclusion, saved items, idempotent applications, tasks, status transitions, cross-user isolation over HTTP, the full document upload/confirm/download/delete flow including a disguised-file rejection, roadmap, digest preview and test send, cron auth, admin denial, CSRF and export. No server errors were logged. Items in the 🟢 rows below that these checks cover are now verified end-to-end. Not yet covered live: AI assistant (no key), push, real email, ingestion of real sources (disabled by design), and browser UI interactions (the checks were HTTP-level).

## Foundation (R0)
| Item | Status |
|---|---|
| Project config, TS strict, Tailwind design tokens, ESLint | ✅ (build passes) |
| Environment validation (`src/lib/env.ts`, `.env.example`, 503 when unconfigured, `/setup` guide) | ✅ smoke-tested |
| Structured logging with redaction, request IDs | 🟢 |
| Standard API envelope, error mapping, rate limiting, idempotency keys | 🟢 (limiter SQL ✅) |
| Migrations M1–M7 | ✅ apply cleanly on Postgres |
| Auth (magic link + password), callback, sign-out (same-origin check), middleware redirect | 🟢 |

## Student profile (R1)
| Item | Status |
|---|---|
| Profile, preferences, notification preferences auto-created private on signup | ✅ (trigger tested) |
| Editable profile: personal, citizenship/residence, education, grade, graduation, intake, languages/TOEFL status, combinations, activities/projects/awards, skills | 🟢 |
| Initial configuration prefill (one-time, editable) | 🟢 |
| Profile completion and gap analysis | 🟢 |

## Catalogue & discovery (R2)
| Item | Status |
|---|---|
| University search (FTS, filters, URL-persisted chips, pagination, US exclusion from preferences) | ✅ policy test / 🟢 UI |
| University detail, Dream/Target/Realistic/Undecided categorization | 🟢 |
| Program detail with distinct major/minor/double major/concentration/specialization/track/elective labels and formal-availability states; preferred-combination check vs evidence | 🟢 |
| Program & scholarship comparison (cards on mobile, table on desktop) | 🟢 |
| Scholarship catalogue with component coverage, full ride → full tuition ordering | ✅ classification / 🟢 UI |
| Opportunity catalogue, worldwide (no US exclusion) | ✅ policy test / 🟢 UI |
| Source registry (admin CRUD, terms review gate, enable/disable) | 🟢 |
| Ingestion: robots.txt, RSS/Atom, HTML fallback, normalization, dedupe, change detection, evidence, verification, run logs, source health, auto-disable | ✅ pipeline tests / 🟢 Supabase repo |
| Verification queue + manual verification with evidence | 🟢 (DB permissions ✅) |
| Evidence-backed manual record entry | 🟢 |
| Expiry job | 🟢 |

## Eligibility & matching (R3)
| Item | Status |
|---|---|
| Rule engine (age on reference date, citizenship, residence, education country, grade, graduation year, level, language with planned≠completed, field, custom) | ✅ 15 tests |
| Outcome mapping, Unknown never Pass | ✅ |
| Relevance scoring separate from eligibility | ✅ |
| Eligibility & match panels on detail pages, persisted evaluations, background refresh job | 🟢 |

## Workspace (R4)
| Item | Status |
|---|---|
| Saved items | 🟢 (RLS ✅) |
| Applications: create (idempotent), statuses with validated transitions, tasks, notes, essay draft, deadlines, academic-year grouping, status history, linked documents | ✅ transitions / 🟢 UI |
| Documents: signed upload, magic-byte confirm, 60 s signed download, delete (object + row) | ✅ validation & storage policies / 🟢 flow |
| Roadmap: phases, suggestions from profile/intake/deadlines, accept/dismiss, complete/postpone/delete, progress | ✅ generator / 🟢 UI |

## Assistant (R5)
| Item | Status |
|---|---|
| Conversations, messages, feedback, delete | 🟢 (RLS ✅, forged assistant messages blocked ✅) |
| Retrieval + engine eligibility + structured output + citation post-validation | ✅ grounding tests / 🟢 live call (needs `ANTHROPIC_API_KEY`) |
| Bilingual replies, confidence labels, facts vs recommendations, known unknowns, profile-update suggestions (never auto-saved) | 🟢 |

## Notifications & digest (R6)
| Item | Status |
|---|---|
| Sunday schedule per user timezone (DST-safe), idempotent per period | ✅ |
| Digest builder (new vs changed, 7/14/30-day deadlines, tasks, next steps, roadmap) and bilingual email (escaped, unsubscribe) | ✅ |
| In-app inbox, mark read, preview + test-send | 🟢 |
| Email delivery (Resend / console), push (VAPID), retries/backoff, quiet hours, suppression, unsubscribe (POST + one-click) | ✅ helpers / 🟢 delivery |
| Deadline reminders, change notifications | 🟢 |

## Security & privacy
| Item | Status |
|---|---|
| RLS on every table, cross-user isolation (10 tables), forged ownership, ownership transfer, re-parenting, role escalation, verification tampering, internal tables | ✅ 26 DB tests |
| Private storage policies | ✅ |
| No server secrets in client bundles | ✅ (CI check) |
| Data export and account deletion (files first, then cascade) | 🟢 |
| Audit events for security-sensitive actions | 🟢 |
| Malware scanning of uploads | ⬜ |

## Deployment (R7)
| Item | Status |
|---|---|
| CI (typecheck, lint, unit, DB/RLS, audit, build, secret-leak scan) | 🟢 (all steps pass locally) |
| Vercel cron config + GitHub Actions scheduler | 🟢 |
| Deployment, backup/restore and runbook documentation | ✅ `docs/DEPLOYMENT.md` |
| Production deployment | ⬜ requires owner approval and accounts |
| End-to-end browser tests (Playwright) | ⬜ |

## Exact next steps
1. ✅ Done 21 Nov: local stack + acceptance run. Remaining: sign in yourself through the browser (magic link via Mailpit) and click through the UI.
2. Manual browser pass of the smoke checklist in `docs/DEPLOYMENT.md §6` (mobile width + Albanian).
3. `npx supabase gen types typescript --local > src/types/database.ts`, type the clients, re-enable `no-explicit-any` as error.
4. Add Playwright E2E for sign-in → profile → save → application → upload → assistant → digest preview.
5. Review terms of each seeded source, set exact listing/feed URLs, enable them in Admin, and add first evidence-backed records.
