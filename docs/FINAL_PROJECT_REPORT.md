# Pathway 2028 — Final Project Report

**Updated:** 21 November 2026 · **Production:** https://pathway-2028-zeta.vercel.app · **Cost:** €0 (free tiers only; no payment method entered anywhere)

## 1. Deliverables summary
| # | Item | Status (verified) |
|---|---|---|
| 1 | Public URL | **https://pathway-2028-zeta.vercel.app**: health `{"status":"ok","database":"ok"}`, login 200, manifest 200 |
| 2 | PWA install | Manifest (standalone, 192/512 icons, maskable), Apple touch icon, service worker with offline page and user-approved updates. See §3 |
| 3 | Production database | Supabase Free, project `brijezskzfoambicufbx` (eu-central-1). 4 migrations, 46 tables, **0 without RLS**, 86 policies, private documents bucket, **0 users / no dev data copied** |
| 4 | Authentication | Supabase Auth (magic link + password). Production Site URL and callback set to the Vercel domain (verified by `config diff` = 0 changes pending). Uses Supabase's built-in mailer until Resend SMTP is configured (see §5) |
| 5 | AI assistant | **Off by owner decision** (TD-22). Provider abstraction implemented and tested; enable with env vars only |
| 6 | Email | Resend adapter ready, honest delivery states. **Not live yet: Resend API key not provided** |
| 7 | Push | VAPID keys configured in production; subscription UI and delivery implemented; needs a real-device test after sign-in |
| 8 | Sources | Erasmus+ and CMEPIUS RSS ingesting in production (5 real records, all `needs_review`, 5 evidence rows, 0 auto-verified). 8 others manual-only with documented reasons |
| 9 | Tests | Unit 70/70, DB/RLS 26/26, local HTTP acceptance 59/59, Playwright 16/16 (incl. WCAG 2.2 AA axe on 16 pages), production smoke 8/8 |
| 10 | Security | §6 |
| 11 | Free services | §7 |
| 12 | Free-tier limits | §8 |
| 13 | Manual steps | §9 |
| 14 | Possible costs | §10 — none enabled |

## 2. Feature status
Working and tested locally end-to-end in a real browser (Playwright, against local Supabase): magic-link registration (real email via Mailpit), password sign-in, profile initialization (initial configuration prefill, **date of birth not stored in code**) and editing, university search (US excluded), scholarship search with honest coverage, opportunity discovery, eligibility panel, saving, application tracking with tasks and validated statuses, document upload/download/delete with content validation, notification preferences, weekly recap preview, Albanian switch, mobile navigation without horizontal overflow, logout. In production: health, auth redirects, cron authorization, ingestion, security headers.

Not yet exercised in production by a real person: sign-in, profile, documents, push, email (needs your first sign-in and the Resend key).

## 3. PWA installation
The site works in any normal browser; installing adds a home-screen icon and full-screen window. It is a web app, not a native iOS/Android app.
- **Android (Chrome):** open the URL → menu ⋮ → **Install app** / **Add to Home screen**.
- **iPhone (Safari only):** open the URL → Share button → **Add to Home Screen** → Add. Web push on iPhone works only after installing to the Home Screen (iOS 16.4+).
- **Desktop (Chrome/Edge):** install icon at the right of the address bar.
- Updates: when a new version is deployed, a "New version available — Refresh" banner appears; nothing reloads without your tap.

## 4. Automated test results (this session)
| Suite | Result |
|---|---|
| `npm test` | 70 passed |
| `npm run test:db` (real Postgres, RLS) | 26 passed |
| `npm run test:acceptance` (local HTTP) | 59 passed |
| `npm run test:e2e` (Playwright desktop + Pixel 7, axe WCAG 2.2 AA) | 16 passed |
| Production smoke | health ok + DB ok; `/api/v1/me` 401; `/dashboard` → login; cron without/wrong secret 401; cron with secret 200; HSTS, X-Frame-Options, nosniff, Referrer-Policy present |

Bugs found and fixed this phase: orphaned dev server serving stale JS (no page was interactive — invisible to HTTP tests); PWA first-visit reload; text/link contrast below 4.5:1; duplicate accessible name on upload; hourly cron that Vercel Hobby rejects; recap that would never fire with only the daily cron; console email recorded as "sent"; production Auth Site URL still `localhost`.

## 5. Email status
- Provider: **Resend Free** (100/day, 3,000/month, no card). Without your own domain, Resend's shared sender `onboarding@resend.dev` delivers **only to the Resend account owner's address** — matches a single-user launch.
- App emails (recap, deadline reminders, change alerts): production is set to `EMAIL_PROVIDER=resend`; until `RESEND_API_KEY` exists, deliveries are recorded as **failed: "RESEND_API_KEY is not configured"** — never as sent.
- Sign-in emails: currently Supabase's built-in mailer (about 2 emails/hour, only to members of your Supabase organization). After the key exists, point Supabase Auth SMTP at Resend (steps in DEPLOYMENT.md §P5).

## 6. Security review summary
RLS forced on all 46 tables (verified in production); ownership only from `auth.uid()`; cross-user isolation tested (26 DB tests + HTTP tests); private storage with folder policies and 60-second signed URLs; content-sniffed uploads; strict schemas; rate limits; CSRF origin checks; security headers verified in production; service-role key, cron and unsubscribe secrets only in Vercel's encrypted env (the Supabase anon key is public by design and protected by RLS); no secrets in git (repo verified **private**: anonymous API → 404) or client bundles; production secrets are separate from development; `.env.production.local` holds them locally and is gitignored. Privacy: profile private, no public profile pages, `robots: noindex`, date of birth removed from code, AI disabled so no profile data goes to an AI provider, documented on the Privacy page. Not done: malware scanning, external error tracking, legal/child-privacy review (required before any other student is invited).

## 7. Free-tier services used
GitHub (private repo) · Vercel Hobby · Supabase Free · Resend Free (pending key) · Web Push (VAPID, no service) · GitHub Actions (optional scheduler).

## 8. Free-tier limitations
| Service | Limit | Impact / mitigation |
|---|---|---|
| Supabase Free | 500 MB DB, 1 GB storage, 5 GB egress; **pauses after 1 week of inactivity; no automatic backups** | Daily cron keeps it active; take manual backups (`supabase db dump`, DEPLOYMENT.md §P8) |
| Supabase Auth mailer | ~2 emails/hour, org members only | Switch to Resend SMTP |
| Vercel Hobby | Cron once per day (±59 min), 300 s functions, personal use | Daily job is a recap backup; optional GitHub Actions hourly scheduler |
| Resend Free | 100/day; shared sender only to owner | Single-user only; a domain is required before other users |
| GitHub Actions | Free minutes for private repos (monthly quota) | Hourly job ≈ 1 min/run; check usage in GitHub settings |

## 9. Manual steps still required
1. **Resend key**: create `.env.production.local` entry `RESEND_API_KEY=re_...` (file now exists in the project folder; add the line). Then tell me — I will add it to Vercel, configure Supabase SMTP and send a real test email.
2. **First sign-in** at the production URL with **erisaaaf@gmail.com** (admin is granted automatically to this address), click *Use initial configuration*, enter your date of birth yourself.
3. Optional: GitHub repository secrets `APP_URL` and `CRON_SECRET` for the hourly scheduler (values in `.env.production.local`).
4. Optional: enable 2FA on Vercel; delete the unused env var `NEXT_PUBLIC_SUPABASE_ANON_KEY_PROBE` (value "x") in Vercel → Project → Settings → Environment Variables.
5. Review the 5 discovered records in **Sources & review** and verify or reject them.
6. Network note: from this machine two Vercel edge IPs (216.198.79.195, 64.29.17.195) were unreachable while others worked. If the site times out on your Wi-Fi, try mobile data; it is a local network/ISP routing issue, not the app.

## 10. Anything that could incur costs
**No paid service is enabled.** Potential future costs only if you choose them: Supabase Pro (backups/no pausing), Vercel Pro (hourly cron), Resend paid tiers, a custom domain, any AI API. None are configured, and no payment method was added anywhere.
