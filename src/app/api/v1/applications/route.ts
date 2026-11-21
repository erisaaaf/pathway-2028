import { ApiError, dbError, notFound, route } from "@/lib/api/handler";
import { applicationCreate } from "@/lib/validation/schemas";
import { FK, TABLE } from "@/modules/catalogue/service";
import { academicYearOf } from "@/modules/applications/status";
import { z } from "zod";

export const GET = route({ query: z.object({ status: z.string().max(30).optional(), year: z.string().max(10).optional() }) }, async ({ supabase, user, query }) => {
  let q = supabase.from("applications").select("*, application_tasks(id, status, due_at)").eq("user_id", user.id).order("deadline_at", { ascending: true, nullsFirst: false });
  if (query.status) q = q.eq("status", query.status);
  if (query.year) q = q.eq("academic_year", query.year);
  const { data, error } = await q;
  dbError(error);
  return data;
});

/** Idempotent create: an Idempotency-Key header makes retries return the original record. */
export const POST = route({ body: applicationCreate, rateLimit: { bucket: "applications", limit: 30, windowSeconds: 60 } }, async ({ supabase, user, body, req }) => {
  const key = req.headers.get("idempotency-key")?.slice(0, 100) ?? null;
  if (key) {
    const { data: existing } = await supabase.from("applications").select("*").eq("user_id", user.id).eq("idempotency_key", key).maybeSingle();
    if (existing) return existing;
  }
  const row: Record<string, unknown> = {
    user_id: user.id, application_name: body.application_name, deadline_at: body.deadline_at ?? null,
    planned_submission_date: body.planned_submission_date ?? null, portal_url: body.portal_url ?? null, idempotency_key: key,
    academic_year: body.academic_year ?? academicYearOf(body.deadline_at ?? null), status: "interested",
  };
  if (body.item_type && body.item_id) {
    if (body.item_type === "university" as never) throw new ApiError(422, "UNPROCESSABLE", "Track a program, scholarship or opportunity.");
    const { data: target } = await supabase.from(TABLE[body.item_type]).select("id, application_url, deadline_at").eq("id", body.item_id).maybeSingle();
    if (!target) throw notFound();
    row[FK[body.item_type]] = body.item_id;
    row.portal_url ??= target.application_url ?? null;
    row.deadline_at ??= target.deadline_at ?? null;
    row.academic_year ??= academicYearOf((row.deadline_at as string) ?? null);
  }
  const { data, error } = await supabase.from("applications").insert(row).select().single();
  dbError(error);
  return data;
});
