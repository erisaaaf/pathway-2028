import { z } from "zod";
import { ApiError, audit, requireRole, route } from "@/lib/api/handler";
import { createServiceClient } from "@/lib/supabase/server";
import { evidenceInput, uuid } from "@/lib/validation/schemas";
import { isOnDomain } from "@/modules/discovery/normalize";

const TABLE = { opportunity: "opportunities", scholarship: "scholarships", program: "academic_programs", university: "universities" } as const;
const body = z.object({
  status: z.enum(["verified", "needs_review", "rejected", "unverified"]),
  reason: z.string().min(5).max(1000),
  claims_checked: z.array(z.string()).default([]),
  evidence: z.array(evidenceInput).default([]),
  official_domain: z.string().optional(),
}).strict();

/** Manual verification with evidence (Doc 05 §4.11). "verified" requires official evidence on the official domain. */
export const POST = route({ body }, async ({ supabase, user, params, body, requestId }) => {
  await requireRole(supabase, "verifier").catch(() => requireRole(supabase, "admin"));
  const kind = z.enum(["opportunity", "scholarship", "program", "university"]).parse(params.type);
  const id = uuid.parse(params.id);
  const svc = createServiceClient();
  const { data: item } = await svc.from(TABLE[kind]).select("id").eq("id", id).maybeSingle();
  if (!item) throw new ApiError(404, "NOT_FOUND", "Item not found.");
  if (body.status === "verified") {
    const official = body.evidence.filter((e) => e.authority.startsWith("official") && (!body.official_domain || isOnDomain(e.source_url, body.official_domain)));
    if (!official.length) throw new ApiError(422, "EVIDENCE_REQUIRED", "Verified status requires at least one official-source excerpt. Third-party listings cannot verify a record.");
  }
  const evIds: string[] = [];
  for (const e of body.evidence) {
    const { data } = await svc.from("source_evidence").insert({ item_kind: kind, item_id: id, claim_type: e.claim_type, source_url: e.source_url, excerpt: e.excerpt, authority: e.authority }).select("id").single();
    if (data) evIds.push(data.id);
  }
  await svc.from("verification_records").insert({ item_kind: kind, item_id: id, status: body.status, method: "manual", policy: "manual-review-v1", checked_by: user.id, claims_checked: body.claims_checked, reason: body.reason, evidence_ids: evIds, next_review_at: new Date(Date.now() + 30 * 86_400_000).toISOString() });
  await svc.from(TABLE[kind]).update({ verification_status: body.status, ...(body.status === "verified" ? { last_verified_at: new Date().toISOString() } : {}) }).eq("id", id);
  await audit("verification.manual", user.id, kind, id, requestId, { status: body.status });
  return { status: body.status };
});
