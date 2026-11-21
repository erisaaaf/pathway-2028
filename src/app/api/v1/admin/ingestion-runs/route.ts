import { z } from "zod";
import { audit, dbError, requireRole, route } from "@/lib/api/handler";
import { createServiceClient } from "@/lib/supabase/server";
import { runJobs } from "@/modules/jobs/worker";
import { uuid } from "@/lib/validation/schemas";

export const maxDuration = 120;

export const GET = route({}, async ({ supabase }) => {
  await requireRole(supabase, "admin");
  const { data, error } = await createServiceClient().from("ingestion_runs").select("*, sources(name)").order("started_at", { ascending: false }).limit(50);
  dbError(error);
  return data;
});

/** Queue (and immediately run) an ingestion for one approved source. */
export const POST = route({ body: z.object({ source_id: uuid }).strict(), rateLimit: { bucket: "ingest-manual", limit: 10, windowSeconds: 600 } }, async ({ supabase, user, body, requestId }) => {
  await requireRole(supabase, "admin");
  const svc = createServiceClient();
  const { error } = await svc.from("jobs").insert({ kind: "source.ingest", payload: { source_id: body.source_id }, idempotency_key: `manual:${body.source_id}:${Date.now()}`, max_attempts: 1 });
  dbError(error);
  await audit("ingestion.manual", user.id, "source", body.source_id, requestId);
  const processed = await runJobs(3);
  return { processed };
});
