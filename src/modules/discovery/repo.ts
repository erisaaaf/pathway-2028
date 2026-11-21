import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CandidateRecord, DiscoveryRepository, RunStats, SourceRecord } from "./pipeline";

const T = { opportunity: "opportunities", scholarship: "scholarships" } as const;

/** Service-role implementation of the ingestion persistence port. */
export class SupabaseDiscoveryRepo implements DiscoveryRepository {
  constructor(private svc: SupabaseClient) {}

  async startRun(sourceId: string) {
    const { data, error } = await this.svc.from("ingestion_runs").insert({ source_id: sourceId }).select("id").single();
    if (error) throw new Error(error.message);
    return data.id as string;
  }
  async finishRun(runId: string, s: RunStats, error?: string) {
    await this.svc.from("ingestion_runs").update({
      finished_at: new Date().toISOString(), status: error ? "failed" : "succeeded", error_summary: error?.slice(0, 1000) ?? null,
      records_found: s.found, records_created: s.created, records_updated: s.updated, records_unchanged: s.unchanged, records_rejected: s.rejected,
    }).eq("id", runId);
  }
  async recordCheck(sourceId: string, c: { httpStatus: number | null; method: string; robotsAllowed: boolean; summary: string }) {
    await this.svc.from("source_checks").insert({ source_id: sourceId, http_status: c.httpStatus, access_method: c.method, robots_allowed: c.robotsAllowed, result_summary: c.summary });
    await this.svc.from("sources").update({ robots_checked_at: new Date().toISOString() }).eq("id", sourceId);
  }
  async findExisting(kind: SourceRecord["itemKind"], canonicalUrl: string, fp: string) {
    const cols = "id, verification_status, content_hash, deadline_at, opens_at, application_url, funding_type" + (kind === "opportunity" ? ", start_date, end_date, age_min, age_max" : "");
    // Two parameterized lookups (canonical URL first, then fingerprint) — no string-built filters.
    let { data } = await this.svc.from(T[kind]).select(cols).eq("canonical_url", canonicalUrl).limit(1);
    if (!data?.length) ({ data } = await this.svc.from(T[kind]).select(cols).eq("fingerprint", fp).limit(1));
    const row = (data as any[] | null)?.[0];
    if (!row) return null;
    return { id: row.id, verificationStatus: row.verification_status, contentHash: row.content_hash, fields: row };
  }
  private row(kind: SourceRecord["itemKind"], c: CandidateRecord, sourceId?: string) {
    const base: Record<string, unknown> = {
      title: c.title, provider_name: c.providerName, description: c.description, country_code: c.countryCode, deadline_at: c.deadlineAt,
      application_url: c.canonicalUrl, canonical_url: c.canonicalUrl, fingerprint: c.fingerprint, content_hash: c.contentHash, last_checked_at: new Date().toISOString(),
    };
    if (sourceId) base.source_id = sourceId;
    if (kind === "opportunity") Object.assign(base, { category_code: c.category ?? "other", age_min: c.ageMin, age_max: c.ageMax, age_reference: c.ageReference });
    else base.official_url = c.canonicalUrl; // degree level unknown from a feed entry: left null, never guessed
    return base;
  }
  async insertItem(kind: SourceRecord["itemKind"], c: CandidateRecord, sourceId: string) {
    const { data, error } = await this.svc.from(T[kind]).insert(this.row(kind, c, sourceId)).select("id").single();
    if (error) throw new Error(error.message);
    return data.id as string;
  }
  async updateItem(kind: SourceRecord["itemKind"], id: string, c: CandidateRecord) {
    const { data: cur } = await this.svc.from(T[kind]).select("record_version").eq("id", id).maybeSingle();
    const patch = this.row(kind, c);
    if (kind === "opportunity") patch.record_version = ((cur as any)?.record_version ?? 1) + 1;
    await this.svc.from(T[kind]).update(patch).eq("id", id);
  }
  async touchItem(kind: SourceRecord["itemKind"], id: string) {
    await this.svc.from(T[kind]).update({ last_checked_at: new Date().toISOString() }).eq("id", id);
  }
  async addEvidence(kind: SourceRecord["itemKind"], itemId: string, sourceId: string, e: any) {
    await this.svc.from("source_evidence").insert({
      source_id: sourceId, item_kind: kind, item_id: itemId, claim_type: e.claimType, source_url: e.url, page_title: e.pageTitle,
      captured_at: e.capturedAt, content_hash: e.contentHash, excerpt: e.excerpt, authority: e.sourceAuthority,
    });
  }
  async addChanges(kind: SourceRecord["itemKind"], itemId: string, changes: Array<{ field: string; oldValue: unknown; newValue: unknown }>, sourceId: string) {
    if (!changes.length) return;
    await this.svc.from("item_change_log").insert(changes.map((c) => ({ item_kind: kind, item_id: itemId, field_name: c.field, old_value: c.oldValue, new_value: c.newValue, source_id: sourceId })));
  }
  async setVerification(kind: SourceRecord["itemKind"], itemId: string, d: { status: string; method: string; policy: string; claimsChecked: string[]; reason: string }) {
    const { data: prev } = await this.svc.from("verification_records").select("id").eq("item_kind", kind).eq("item_id", itemId).order("checked_at", { ascending: false }).limit(1);
    await this.svc.from("verification_records").insert({
      item_kind: kind, item_id: itemId, status: d.status, method: d.method, policy: d.policy, claims_checked: d.claimsChecked, reason: d.reason,
      supersedes_id: prev?.[0]?.id ?? null, next_review_at: new Date(Date.now() + 14 * 86_400_000).toISOString(),
    });
    await this.svc.from(T[kind]).update({ verification_status: d.status, ...(d.status === "verified" ? { last_verified_at: new Date().toISOString() } : {}) }).eq("id", itemId);
  }
  async markSourceResult(sourceId: string, ok: boolean, error?: string) {
    const { data: s } = await this.svc.from("sources").select("consecutive_failures, polling_interval_hours").eq("id", sourceId).single();
    const failures = ok ? 0 : (s?.consecutive_failures ?? 0) + 1;
    const hours = s?.polling_interval_hours ?? 24;
    await this.svc.from("sources").update({
      consecutive_failures: failures,
      next_check_at: new Date(Date.now() + hours * 3_600_000 * (ok ? 1 : Math.min(8, 2 ** (failures - 1)))).toISOString(),
      ...(ok ? { last_success_at: new Date().toISOString(), last_error: null } : { last_error: error?.slice(0, 500) ?? "error" }),
      // Auto-disable after repeated failures so a broken/blocked source stops being hit.
      ...(failures >= 5 ? { enabled: false } : {}),
    }).eq("id", sourceId);
  }
}

export function toSourceRecord(s: Record<string, any>): SourceRecord {
  return {
    id: s.id, name: s.name, providerName: s.provider_name, baseUrl: s.base_url, feedUrl: s.feed_url, domain: s.domain,
    accessMethod: s.access_method, authority: s.authority, countryCode: s.country_code, itemKind: s.item_kind === "scholarship" ? "scholarship" : "opportunity",
  };
}
