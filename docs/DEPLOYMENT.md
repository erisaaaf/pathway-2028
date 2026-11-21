# Deployment & Operations Guide

Nothing in this guide has been executed against paid or production services. Steps marked **(owner)** need your accounts or approval.

## 1. Local development
```bash
npm install
# Start Docker Desktop, then:
npm run db:start            # Supabase local stack; applies supabase/migrations
cp .env.example .env.local  # paste API URL, anon key, service_role key printed by db:start
# generate secrets
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # CRON_SECRET, UNSUBSCRIBE_SECRET
npm run dev                 # http://localhost:3000
```
Magic-link emails in local dev appear in Inbucket/Mailpit (URL printed by `db:start`). Set `ADMIN_EMAILS=you@example.com` to get the admin console on first sign-in.

Reset local DB: `npm run db:reset` (re-applies all migrations; destroys local data only). Stop: `npm run db:stop`.

**Windows note — ports:** Windows/Hyper-V reserves TCP 54221–54420 on this machine (`netsh interface ipv4 show excludedportrange protocol=tcp`), which blocks Supabase's default ports. This project therefore uses **55320–55329** (`supabase/config.toml`): API `http://127.0.0.1:55321`, DB `55322`, Studio `http://127.0.0.1:55323`, Mailpit (magic-link emails) `http://127.0.0.1:55324`.

**Acceptance test (local only):** with the stack and `npm run dev` running, `npm run test:acceptance` creates two synthetic accounts (`student-a@pathway.test`, `student-b@pathway.test`) in the local DB and drives 59 checks over HTTP. It refuses to run if the Supabase URL is not local.

## 2. Tests
| Command | What it runs |
|---|---|
| `npm test` | 61 unit tests: eligibility, age, funding, matching, discovery pipeline, robots, feeds, verification policy, schedule/DST, digest, rendering, validation, transitions, grounding, geographic policy |
| `npm run test:db` | Applies all migrations to real Postgres (PGlite) and runs 26 RLS/permission/constraint tests |
| `npm run typecheck` / `npm run lint` / `npm run build` | Static checks and production build |

## 3. Environments
| Env | Database | Notes |
|---|---|---|
| Local | `supabase start` | console email; no external sends |
| Preview | separate Supabase project (owner) | non-production data only; never copy production documents |
| Production | Supabase project (owner) | protected secrets, backups, monitored jobs |

## 4. Production setup (owner)
1. **Supabase**: create a project (region close to Kosovo, e.g. EU Central). Link and push migrations: `npx supabase link --project-ref <ref>` then `npx supabase db push` — review the diff first; never run destructive changes unreviewed.
2. **Auth**: Site URL = your domain; redirect URL `https://<domain>/auth/callback`; configure custom SMTP for auth emails before inviting users.
3. **Storage**: migration creates the private `documents` bucket (10 MB, allowed MIME list). Confirm it shows *Private*.
4. **Vercel**: import the repo; set env vars from `.env.example` in the encrypted store (Production + Preview scopes separately). Only `NEXT_PUBLIC_*` are public. Never prefix service-role, AI, email or cron secrets with `NEXT_PUBLIC`.
5. **Scheduling**: either Vercel Cron (`vercel.json`; hourly requires a paid plan) **or** the free GitHub Actions scheduler — add repository secrets `APP_URL` and `CRON_SECRET`. Vercel automatically sends `Authorization: Bearer $CRON_SECRET` to cron paths.
6. **Email (optional)**: Resend account, verify the sending domain with SPF, DKIM and DMARC; set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM`.
7. **Push (optional)**: `npx web-push generate-vapid-keys`; set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
8. **AI (optional)**: `ANTHROPIC_API_KEY`; usage is billed per token by Anthropic.
9. Domain, HTTPS, DNS (owner).

## 5. Deploy order
1. Apply reviewed migrations (expand → deploy → contract for breaking changes).
2. Deploy the app; check `GET /api/health` returns `{"status":"ok"}`.
3. Run the smoke checklist (§6).
4. Enable the scheduler.

## 6. Smoke checklist
- [ ] Sign in by magic link; `/dashboard` loads; language switch EN ⇄ SQ persists.
- [ ] Profile → *Use initial configuration*; edit a field; profile version increments.
- [ ] Universities list hides US institutions; Opportunities list does not filter by country.
- [ ] Save an item, open Saved, remove it.
- [ ] Track an application, add a task, mark done, change status (invalid transitions refused).
- [ ] Upload a PDF, download (URL expires after 60 s), delete.
- [ ] Notifications → *Preview this week's recap*; *Send test recap* (console log or email).
- [ ] `curl -H "Authorization: Bearer $CRON_SECRET" $APP_URL/api/internal/cron/hourly` returns 200; without header 401.
- [ ] Assistant answers with sources (if key configured).
- [ ] Second test account cannot see the first account's data.

## 7. Monitoring
- Logs: JSON lines on stdout (Vercel log drains). Key events: `api_request_failed`, `cron_failed`, `job_failed`, `delivery_failed`, `assistant_dropped_citations`, `cron_unauthorized`, `rate_limit_unavailable`.
- Alerts to configure (owner): repeated 5xx, `cron_failed`, `job_failed` with state `dead`, digest not generated on Sunday, email bounce rate, repeated `cron_unauthorized`.
- Admin console: source health, ingestion runs, dead-letter jobs.
- Error tracking: not wired; recommended Sentry (`@sentry/nextjs`) with PII scrubbing.

## 8. Backups & recovery
- Database: Supabase daily backups (plan-dependent); enable PITR on paid plans for a smaller data-loss window.
- **Storage objects are not included in database backups**; schedule a periodic copy of the `documents` bucket (e.g. `supabase storage` CLI or S3-compatible sync) to a separate private location.
- Restore drill (quarterly): restore the latest backup into a separate project, run `npm run test:db` against migrations, sign in with a test account, record recovery time.
- Rollback: redeploy the previous Vercel build; database fixes are forward migrations (never edit an applied migration).

## 9. Runbooks
- **Failed ingestion**: Admin → Sources shows `last_error`; check robots.txt/terms; disable if prohibited; fix URL/method; *Run now*. Sources auto-disable after 5 consecutive failures.
- **Digest not sent**: check `weekly_reports` row for the period; `notification_deliveries` state/last_error; user's `digest_paused`/unsubscribe; email provider status; re-run hourly cron (idempotent).
- **Credential exposure**: rotate in provider + Vercel, redeploy, review `audit_events` and provider logs; rotating `UNSUBSCRIBE_SECRET` invalidates existing unsubscribe links.
- **Migration failure**: stop promotion, keep logs, inspect state, write a corrective migration.
- **Unexpected data access**: disable the endpoint/credential, preserve `audit_events`, assess scope.

## P. Production (deployed 21 Nov 2026, free tiers only)
| Item | Value |
|---|---|
| URL | https://pathway-2028-zeta.vercel.app |
| Vercel project | `pathway-2028` (Hobby), deployed with `npx vercel deploy --prod` (GitHub auto-deploy not connected: Vercel account has no GitHub login connection) |
| Supabase | project `pathway-2028`, ref `brijezskzfoambicufbx`, eu-central-1, Free plan (org "Bosser") |
| Secrets | Vercel encrypted env (production). Local copy: `.env.production.local` (gitignored). DB password only local |

**P1 Migrations:** `npx supabase db push --remote --dry-run` → review → `npx supabase db push --remote`. Never edit an applied migration.
**P2 Auth URLs:** production-only settings live in `deploy/supabase-production/supabase/config.toml` (declares only what differs). Preview: `npx supabase config diff --workdir deploy/supabase-production --remote=brijezskzfoambicufbx`; apply with `config push`.
**P3 Env vars:** `printf "%s" "$VALUE" | npx vercel env add NAME --environment production --force` (public values need `--type config`). Redeploy after changes.
**P4 Scheduling:** Vercel cron `/api/internal/cron/daily` at 08:15 UTC (expiry, reminders, Sunday recap backup, change alerts, ingestion). Optional hourly: add GitHub secrets `APP_URL=https://pathway-2028-zeta.vercel.app` and `CRON_SECRET` (repo → Settings → Secrets and variables → Actions).
**P5 Email:** add `RESEND_API_KEY` to Vercel. Supabase Auth SMTP (Dashboard → Authentication → Emails → SMTP Settings): host `smtp.resend.com`, port `465`, user `resend`, password = the Resend API key, sender `onboarding@resend.dev`, name `Pathway 2028`.
**P6 Enabling AI later:** `AI_PROVIDER=openai_compatible`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` (or `AI_PROVIDER=anthropic` + `ANTHROPIC_API_KEY`), then redeploy. Read the provider's terms for under-18 users first.
**P7 Smoke test:** health 200 with database ok; `/api/v1/me` 401; cron 401 without secret and 200 with it.
**P8 Backups (Free plan has none):** `npx supabase db dump --linked -f backup-$(date +%F).sql` and `--data-only`; store privately (never in git). Download documents from Supabase Storage separately.
