import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";
import { ingestSource, PermanentSourceError } from "@/modules/discovery/pipeline";
import { SupabaseDiscoveryRepo, toSourceRecord } from "@/modules/discovery/repo";
import { nextRetryDelayMs } from "@/modules/notifications/schedule";
import { personalize } from "@/modules/personalization/service";
import { loadProfileBundle } from "@/modules/profile/service";

/** Enqueue due sources (enabled + terms permitted) as idempotent jobs. */
export async function scheduleSourceChecks(now = new Date()) {
  const svc = createServiceClient();
  const { data: sources } = await svc.from("sources").select("id").eq("enabled", true).eq("terms_review_status", "permitted").lte("next_check_at", now.toISOString());
  const bucket = now.toISOString().slice(0, 13);
  let queued = 0;
  for (const s of sources ?? []) {
    const { error } = await svc.from("jobs").insert({ kind: "source.ingest", payload: { source_id: s.id }, idempotency_key: `ingest:${s.id}:${bucket}`, max_attempts: 4 });
    if (!error) queued++;
  }
  return { queued };
}

/** Mark records whose deadline has passed as expired, with an audit trail. */
export async function expireStaleRecords(today: string) {
  const svc = createServiceClient();
  let expired = 0;
  for (const [table, kind] of [["opportunities", "opportunity"], ["scholarships", "scholarship"]] as const) {
    const { data } = await svc.from(table).select("id").lt("deadline_at", today).not("verification_status", "in", "(expired,rejected)").limit(500);
    for (const r of data ?? []) {
      await svc.from(table).update({ verification_status: "expired", status: "closed" }).eq("id", r.id);
      await svc.from("verification_records").insert({ item_kind: kind, item_id: r.id, status: "expired", method: "automated", policy: "deadline-expiry-v1", claims_checked: ["deadline"], reason: "The published deadline has passed." });
      expired++;
    }
  }
  return { expired };
}

async function refreshMatches(userId: string) {
  const svc = createServiceClient();
  const bundle = await loadProfileBundle(svc, userId);
  const { data: saved } = await svc.from("saved_items").select("program_id, scholarship_id, opportunity_id").eq("user_id", userId);
  const [{ data: opps }, { data: schs }] = await Promise.all([
    svc.from("opportunities").select("id").not("verification_status", "in", "(expired,rejected)").order("first_seen_at", { ascending: false }).limit(100),
    svc.from("scholarships").select("id").not("verification_status", "in", "(expired,rejected)").order("first_seen_at", { ascending: false }).limit(100),
  ]);
  const targets: Array<["program" | "scholarship" | "opportunity", string]> = [
    ...(opps ?? []).map((o) => ["opportunity", o.id] as ["opportunity", string]),
    ...(schs ?? []).map((s) => ["scholarship", s.id] as ["scholarship", string]),
    ...((saved ?? []).filter((s) => s.program_id).map((s) => ["program", s.program_id] as ["program", string])),
  ];
  // Service client reads public catalogue rows; results are written for THIS user only.
  for (const [kind, id] of targets) await personalize(svc, userId, kind, id, bundle, true);
  return targets.length;
}

/** Process queued jobs with SKIP LOCKED claiming, bounded retries and dead-lettering. */
export async function runJobs(limit = 10) {
  const svc = createServiceClient();
  const { data: jobs, error } = await svc.rpc("claim_jobs", { p_limit: limit });
  if (error) throw new Error(error.message);
  const results: Array<{ id: string; kind: string; state: string }> = [];
  for (const job of (jobs ?? []) as any[]) {
    try {
      if (job.kind === "source.ingest") {
        const { data: src } = await svc.from("sources").select("*").eq("id", job.payload.source_id).single();
        if (!src || !src.enabled || src.terms_review_status !== "permitted") throw new PermanentSourceError("source disabled or not permitted");
        await ingestSource(toSourceRecord(src), new SupabaseDiscoveryRepo(svc));
      } else if (job.kind === "matches.refresh") {
        await refreshMatches(job.payload.user_id);
      } else {
        throw new PermanentSourceError(`unknown job kind ${job.kind}`);
      }
      await svc.from("jobs").update({ state: "succeeded", finished_at: new Date().toISOString(), last_error: null }).eq("id", job.id);
      results.push({ id: job.id, kind: job.kind, state: "succeeded" });
    } catch (e) {
      const permanent = e instanceof PermanentSourceError;
      const delay = permanent ? null : nextRetryDelayMs(job.attempts, job.max_attempts);
      const state = delay == null ? "dead" : "queued";
      await svc.from("jobs").update({ state, last_error: (e as Error).message.slice(0, 1000), run_after: new Date(Date.now() + (delay ?? 0)).toISOString(), locked_at: null, ...(state === "dead" ? { finished_at: new Date().toISOString() } : {}) }).eq("id", job.id);
      logger.warn("job_failed", { jobId: job.id, kind: job.kind, attempts: job.attempts, state, err: e });
      results.push({ id: job.id, kind: job.kind, state });
    }
  }
  return results;
}
