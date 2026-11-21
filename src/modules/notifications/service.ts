import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/server";
import { publicEnv, serverEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { buildDigest, type DigestChange, type DigestItem } from "./digest";
import { renderDigestEmail } from "./render";
import { sendEmail, sendPush } from "./channels";
import { digestDue, digestIdempotencyKey, DIGEST_TEMPLATE_VERSION, inQuietHours, nextRetryDelayMs, notificationDedupeKey, signUnsubscribe, type Weekday } from "./schedule";
import { loadProfileBundle, profileGaps } from "@/modules/profile/service";
import { classifyFunding } from "@/modules/funding/classify";
import { daysBetween, todayIn } from "@/modules/shared/dates";

type Svc = SupabaseClient;

function minusDays(iso: string, n: number) {
  return new Date(Date.parse(iso + "T00:00:00Z") - n * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Create an in-app notification plus channel deliveries, deduplicated by (user, dedupe_key).
 * Returns false if it already existed (idempotent).
 */
export async function notify(svc: Svc, userId: string, n: { type: string; title: string; body?: string; linkPath?: string; itemKind?: string; itemId?: string; priority?: "low" | "normal" | "high"; dedupeKey: string; email?: boolean; push?: boolean }) {
  const { data: prefs } = await svc.from("notification_preferences").select("*").eq("user_id", userId).single();
  if (!prefs || prefs.digest_paused) return false;
  const { data, error } = await svc.from("notifications").insert({
    user_id: userId, type: n.type, title: n.title, body: n.body ?? null, link_path: n.linkPath ?? null, item_kind: n.itemKind ?? null, item_id: n.itemId ?? null, priority: n.priority ?? "normal", dedupe_key: n.dedupeKey,
  }).select("id").single();
  if (error) {
    if (error.code === "23505") return false;
    throw new Error(error.message);
  }
  const deliveries = [];
  if (n.email && prefs.email_enabled && !prefs.unsubscribed_all_at) deliveries.push({ notification_id: data.id, user_id: userId, channel: "email" });
  if (n.push && prefs.push_enabled) deliveries.push({ notification_id: data.id, user_id: userId, channel: "web_push" });
  if (deliveries.length) await svc.from("notification_deliveries").insert(deliveries);
  return true;
}

async function digestItems(svc: Svc, userId: string, since: string): Promise<DigestItem[]> {
  const [opps, schs, progs, matches] = await Promise.all([
    svc.from("opportunities").select("id, title, provider_name, application_url, canonical_url, deadline_at, verification_status, funding_type, first_seen_at").gte("first_seen_at", since).not("verification_status", "in", "(rejected,expired)").limit(50),
    svc.from("scholarships").select("id, title, provider_name, application_url, official_url, deadline_at, verification_status, first_seen_at, scholarship_coverage(component, coverage, coverage_value)").gte("first_seen_at", since).not("verification_status", "in", "(rejected,expired)").limit(50),
    svc.from("academic_programs").select("id, title, official_url, deadline_at, verification_status, created_at, universities(name)").gte("created_at", since).limit(50),
    svc.from("match_results").select("item_id, score").eq("user_id", userId),
  ]);
  const score = new Map((matches.data ?? []).map((m) => [m.item_id, m.score as number]));
  return [
    ...(opps.data ?? []).map((o) => ({ id: o.id, kind: "opportunity" as const, title: o.title, provider: o.provider_name, url: o.application_url ?? o.canonical_url ?? "", deadline: o.deadline_at, verification: o.verification_status, funding: o.funding_type, firstSeenAt: o.first_seen_at, score: score.get(o.id) })),
    ...(schs.data ?? []).map((s: any) => ({ id: s.id, kind: "scholarship" as const, title: s.title, provider: s.provider_name, url: s.official_url ?? s.application_url ?? "", deadline: s.deadline_at, verification: s.verification_status, funding: classifyFunding((s.scholarship_coverage ?? []).map((c: any) => ({ component: c.component, coverage: c.coverage, value: c.coverage_value }))).type, firstSeenAt: s.first_seen_at, score: score.get(s.id) })),
    ...(progs.data ?? []).map((p: any) => ({ id: p.id, kind: "program" as const, title: p.title, provider: p.universities?.name ?? "", url: p.official_url ?? "", deadline: p.deadline_at, verification: p.verification_status, firstSeenAt: p.created_at, score: score.get(p.id) })),
  ];
}

/** Build, store and (optionally) deliver one user's digest. Idempotent per user/period/template. */
export async function generateDigestForUser(userId: string, opts: { preview?: boolean; sendTest?: boolean; now?: Date } = {}) {
  const svc = createServiceClient();
  const now = opts.now ?? new Date();
  const bundle = await loadProfileBundle(svc, userId);
  const tz = bundle.preferences.timezone ?? "Europe/Pristina";
  const np = bundle.notificationPrefs;
  const end = todayIn(tz, now);
  const start = minusDays(end, 6);
  const sinceTs = new Date(Date.parse(start + "T00:00:00Z") - 86_400_000).toISOString();

  const [newItems, saved, apps, roadmap] = await Promise.all([
    digestItems(svc, userId, sinceTs),
    svc.from("saved_items").select("opportunity_id, scholarship_id, program_id, opportunities(id,title,provider_name,application_url,deadline_at,verification_status,first_seen_at), scholarships(id,title,provider_name,official_url,deadline_at,verification_status,first_seen_at), academic_programs(id,title,official_url,deadline_at,verification_status,created_at)").eq("user_id", userId),
    svc.from("applications").select("id, application_name, application_tasks(id, title, due_at, status)").eq("user_id", userId),
    svc.from("roadmap_milestones").select("title, status, target_date").eq("user_id", userId).neq("status", "dismissed").order("target_date"),
  ]);

  const savedItems: DigestItem[] = [];
  const savedIds: string[] = [];
  for (const s of (saved.data ?? []) as any[]) {
    const o = s.opportunities, sc = s.scholarships, p = s.academic_programs;
    if (o) savedItems.push({ id: o.id, kind: "opportunity", title: o.title, provider: o.provider_name, url: o.application_url ?? "", deadline: o.deadline_at, verification: o.verification_status, firstSeenAt: o.first_seen_at });
    if (sc) savedItems.push({ id: sc.id, kind: "scholarship", title: sc.title, provider: sc.provider_name, url: sc.official_url ?? "", deadline: sc.deadline_at, verification: sc.verification_status, firstSeenAt: sc.first_seen_at });
    if (p) savedItems.push({ id: p.id, kind: "program", title: p.title, provider: "", url: p.official_url ?? "", deadline: p.deadline_at, verification: p.verification_status, firstSeenAt: p.created_at });
  }
  for (const i of savedItems) savedIds.push(i.id);

  let changes: DigestChange[] = [];
  if (savedIds.length) {
    const { data } = await svc.from("item_change_log").select("item_id, item_kind, field_name, old_value, new_value, changed_at").in("item_id", savedIds).gte("changed_at", sinceTs);
    changes = (data ?? []).map((c) => {
      const it = savedItems.find((s) => s.id === c.item_id)!;
      return { itemId: c.item_id, kind: it.kind, title: it.title, field: c.field_name, oldValue: c.old_value, newValue: c.new_value, url: it.url, changedAt: c.changed_at };
    });
  }
  const tasks = ((apps.data ?? []) as any[]).flatMap((a) => (a.application_tasks ?? []).filter((t: any) => t.status !== "done" && t.due_at).map((t: any) => ({ id: t.id, title: t.title, dueAt: t.due_at, applicationName: a.application_name })));
  const ms = roadmap.data ?? [];
  const summary = buildDigest({
    periodStart: start, periodEnd: end, newItems, savedItems, changes, tasks,
    profileGaps: profileGaps(bundle, bundle.preferences.interface_language ?? "en"),
    roadmap: { completed: ms.filter((m) => m.status === "done").length, total: ms.length, nextMilestone: ms.find((m) => m.status !== "done")?.title ?? null },
    minScore: np.min_relevance ?? 0,
  });

  const periodKey = `${end}:${DIGEST_TEMPLATE_VERSION}`;
  const lang = (bundle.preferences.interface_language ?? "en") as "en" | "sq";
  const row = { user_id: userId, period_key: periodKey, week_start: start, week_end: end, template_version: DIGEST_TEMPLATE_VERSION, language: lang, summary, is_preview: !!opts.preview };
  let reportId: string;
  if (opts.preview) {
    const { data, error } = await svc.from("weekly_reports").upsert({ ...row, generated_at: new Date().toISOString() }, { onConflict: "user_id,period_key,is_preview" }).select("id").single();
    if (error) throw new Error(error.message);
    reportId = data.id;
  } else {
    const { data, error } = await svc.from("weekly_reports").insert(row).select("id").single();
    if (error?.code === "23505") return { skipped: true, reason: "already_generated", periodKey };
    if (error) throw new Error(error.message);
    reportId = data.id;
    await notify(svc, userId, { type: "weekly_recap", title: lang === "sq" ? "Përmbledhja javore është gati" : "Your weekly recap is ready", linkPath: `/notifications/reports/${reportId}`, dedupeKey: digestIdempotencyKey(userId, periodKey) });
    const deliveries = [];
    if (np.weekly_digest_email && np.email_enabled && !np.unsubscribed_all_at) deliveries.push({ weekly_report_id: reportId, user_id: userId, channel: "email" });
    if (np.weekly_digest_push && np.push_enabled) deliveries.push({ weekly_report_id: reportId, user_id: userId, channel: "web_push" });
    if (deliveries.length) await svc.from("notification_deliveries").insert(deliveries);
  }
  if (opts.preview && opts.sendTest) {
    await svc.from("notification_deliveries").delete().eq("weekly_report_id", reportId).eq("channel", "email");
    await svc.from("notification_deliveries").insert({ weekly_report_id: reportId, user_id: userId, channel: "email" });
    await dispatchPending({ onlyReportId: reportId });
  }
  return { id: reportId, periodKey, summary };
}

/** Hourly: generate digests for users whose local schedule is due (DST-safe). */
export async function runDigestCron(now = new Date()) {
  const svc = createServiceClient();
  const { data: users } = await svc.from("notification_preferences").select("user_id, digest_day, digest_hour, digest_paused, weekly_digest_email, weekly_digest_push, in_app_enabled");
  const { data: prefs } = await svc.from("user_preferences").select("user_id, timezone");
  const tzOf = new Map((prefs ?? []).map((p) => [p.user_id, p.timezone as string]));
  let generated = 0;
  for (const u of users ?? []) {
    const due = digestDue(now, { enabled: true, day: u.digest_day as Weekday, hour: u.digest_hour, timeZone: tzOf.get(u.user_id) ?? "Europe/Pristina", paused: u.digest_paused });
    if (!due.due) continue;
    try {
      const r = await generateDigestForUser(u.user_id, { now });
      if (!("skipped" in r)) generated++;
    } catch (e) {
      logger.error("digest_generation_failed", { userId: u.user_id, err: e });
    }
  }
  return { generated };
}

/** Deadline reminders for saved items and applications at the user's lead days (Doc 10 §6). */
export async function runDeadlineReminders(now = new Date()) {
  const svc = createServiceClient();
  const { data: prefs } = await svc.from("notification_preferences").select("user_id, deadline_alerts, deadline_lead_days").eq("deadline_alerts", true);
  let sent = 0;
  for (const p of prefs ?? []) {
    const { data: up } = await svc.from("user_preferences").select("timezone, interface_language").eq("user_id", p.user_id).single();
    const today = todayIn(up?.timezone ?? "Europe/Pristina", now);
    const sq = up?.interface_language === "sq";
    const { data: apps } = await svc.from("applications").select("id, application_name, deadline_at, status").eq("user_id", p.user_id).not("deadline_at", "is", null).in("status", ["discovered", "interested", "planning", "preparing"]);
    for (const a of apps ?? []) {
      const days = daysBetween(today, a.deadline_at);
      if (!(p.deadline_lead_days ?? [14, 7, 2]).includes(days)) continue;
      const ok = await notify(svc, p.user_id, {
        type: days <= 2 ? "deadline_approaching" : "deadline_upcoming",
        title: sq ? `${a.application_name}: afati për ${days} ditë` : `${a.application_name}: deadline in ${days} days`,
        body: a.deadline_at, linkPath: `/applications/${a.id}`, priority: days <= 2 ? "high" : "normal",
        dedupeKey: notificationDedupeKey(p.user_id, "deadline", a.id, `${a.deadline_at}:${days}`), email: true, push: true,
      });
      if (ok) sent++;
    }
  }
  return { sent };
}

/** Notify users who saved an item when a material change was recorded (Doc 10 §6). */
export async function runChangeNotifications() {
  const svc = createServiceClient();
  const { data: changes } = await svc.from("item_change_log").select("*").eq("notified", false).limit(200);
  let sent = 0;
  for (const c of changes ?? []) {
    const fk = c.item_kind === "opportunity" ? "opportunity_id" : c.item_kind === "scholarship" ? "scholarship_id" : c.item_kind === "program" ? "program_id" : null;
    if (fk) {
      const { data: savers } = await svc.from("saved_items").select("user_id").eq(fk, c.item_id);
      for (const s of savers ?? []) {
        const isDeadline = c.field_name === "deadline_at";
        const ok = await notify(svc, s.user_id, {
          type: isDeadline ? "deadline_changed" : "opportunity_updated",
          title: isDeadline ? "A saved deadline changed" : "A saved item was updated",
          body: `${c.field_name}: ${JSON.stringify(c.old_value)} → ${JSON.stringify(c.new_value)}`,
          linkPath: `/${c.item_kind === "program" ? "programs" : c.item_kind + "s"}/${c.item_id}`, itemKind: c.item_kind, itemId: c.item_id,
          priority: isDeadline ? "high" : "normal", dedupeKey: notificationDedupeKey(s.user_id, "change", c.id), email: isDeadline, push: isDeadline,
        });
        if (ok) sent++;
      }
    }
    await svc.from("item_change_log").update({ notified: true }).eq("id", c.id);
  }
  return { sent };
}

/** Deliver pending email/push with retries, quiet hours and suppression (Doc 10 §8). */
export async function dispatchPending(opts: { onlyReportId?: string; now?: Date } = {}) {
  const svc = createServiceClient();
  const now = opts.now ?? new Date();
  let q = svc.from("notification_deliveries").select("*, notifications(title, body, link_path, priority), weekly_reports(summary, language, period_key)").in("state", ["pending", "scheduled"]).lte("next_attempt_at", now.toISOString()).limit(100);
  if (opts.onlyReportId) q = q.eq("weekly_report_id", opts.onlyReportId);
  const { data: rows } = await q;
  const appUrl = publicEnv().NEXT_PUBLIC_APP_URL;
  const stats = { sent: 0, failed: 0, deferred: 0, suppressed: 0 };
  for (const d of (rows ?? []) as any[]) {
    const { data: np } = await svc.from("notification_preferences").select("*").eq("user_id", d.user_id).single();
    const { data: up } = await svc.from("user_preferences").select("timezone").eq("user_id", d.user_id).single();
    const suppressed = !np || np.digest_paused || (d.channel === "email" && (!np.email_enabled || np.unsubscribed_all_at || (d.weekly_report_id && !np.weekly_digest_email && !opts.onlyReportId))) || (d.channel === "web_push" && !np.push_enabled);
    if (suppressed) {
      await svc.from("notification_deliveries").update({ state: "suppressed" }).eq("id", d.id);
      stats.suppressed++;
      continue;
    }
    const highPriority = d.notifications?.priority === "high";
    if (d.channel === "web_push" && !highPriority && inQuietHours(now, up?.timezone ?? "Europe/Pristina", np.quiet_hours)) {
      await svc.from("notification_deliveries").update({ state: "scheduled", next_attempt_at: new Date(now.getTime() + 3_600_000).toISOString() }).eq("id", d.id);
      stats.deferred++;
      continue;
    }
    let result;
    const unsub = `${appUrl}/unsubscribe?token=${signUnsubscribe(d.user_id, d.weekly_report_id ? "digest" : "all", serverEnv().UNSUBSCRIBE_SECRET)}`;
    if (d.channel === "email") {
      const { data: u } = await svc.auth.admin.getUserById(d.user_id);
      const email = u?.user?.email;
      if (!email) result = { ok: false, permanent: true, error: "no verified email" };
      else if (d.weekly_report_id) {
        const r = renderDigestEmail(d.weekly_reports.summary, d.weekly_reports.language, appUrl, unsub);
        result = await sendEmail(email, r.subject, r.html, r.text, unsub);
      } else {
        const n = d.notifications;
        const link = n.link_path ? appUrl + n.link_path : appUrl;
        result = await sendEmail(email, n.title, `<p>${String(n.title).replace(/</g, "&lt;")}</p><p><a href="${link}">${link}</a></p><p style="font-size:12px"><a href="${unsub}">Unsubscribe</a></p>`, `${n.title}\n${link}\n\nUnsubscribe: ${unsub}`, unsub);
      }
    } else {
      const { data: subs } = await svc.from("push_subscriptions").select("*").eq("user_id", d.user_id);
      const payload = d.weekly_report_id
        ? { title: "Pathway 2028", body: d.weekly_reports.language === "sq" ? "Përmbledhja javore është gati." : "Your weekly recap is ready.", url: "/notifications" }
        : { title: "Pathway 2028", body: d.notifications.title, url: d.notifications.link_path ?? "/notifications" };
      result = { ok: false, permanent: true, error: "no subscriptions" } as { ok: boolean; permanent?: boolean; error?: string; providerMessageId?: string };
      for (const s of subs ?? []) {
        const r = await sendPush(s, payload);
        if (r.ok) result = r;
        else if (r.permanent) await svc.from("push_subscriptions").delete().eq("id", s.id);
      }
    }
    const attempts = d.attempts + 1;
    if (result.ok && "simulated" in result && result.simulated) {
      // Console mode: honestly recorded as not delivered.
      await svc.from("notification_deliveries").update({ state: "skipped", attempts, provider_message_id: result.providerMessageId ?? null, last_error: "console mode: logged, not delivered" }).eq("id", d.id);
      stats.suppressed++;
    } else if (result.ok) {
      await svc.from("notification_deliveries").update({ state: "sent", attempts, sent_at: now.toISOString(), provider_message_id: result.providerMessageId ?? null, last_error: null }).eq("id", d.id);
      if (d.weekly_report_id) await svc.from("weekly_reports").update({ delivery_status: "sent" }).eq("id", d.weekly_report_id);
      stats.sent++;
    } else {
      const delay = result.permanent ? null : nextRetryDelayMs(attempts);
      await svc.from("notification_deliveries").update(delay == null
        ? { state: "failed", attempts, last_error: result.error?.slice(0, 500) }
        : { state: "pending", attempts, last_error: result.error?.slice(0, 500), next_attempt_at: new Date(now.getTime() + delay).toISOString() }).eq("id", d.id);
      stats.failed++;
      logger.warn("delivery_failed", { deliveryId: d.id, channel: d.channel, attempts, permanent: !!result.permanent });
    }
  }
  return stats;
}
