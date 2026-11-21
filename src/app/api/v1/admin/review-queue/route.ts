import { requireRole, route } from "@/lib/api/handler";
import { createServiceClient } from "@/lib/supabase/server";

export const GET = route({}, async ({ supabase }) => {
  await requireRole(supabase, "verifier").catch(() => requireRole(supabase, "admin"));
  const svc = createServiceClient();
  const statuses = ["discovered", "unverified", "needs_review", "updated"];
  const [o, s, p, dead] = await Promise.all([
    svc.from("opportunities").select("id, title, provider_name, verification_status, deadline_at, application_url, first_seen_at").in("verification_status", statuses).order("first_seen_at", { ascending: false }).limit(100),
    svc.from("scholarships").select("id, title, provider_name, verification_status, deadline_at, official_url, first_seen_at").in("verification_status", statuses).order("first_seen_at", { ascending: false }).limit(100),
    svc.from("academic_programs").select("id, title, verification_status, official_url, created_at").in("verification_status", statuses).limit(100),
    svc.from("jobs").select("id, kind, last_error, attempts, created_at").eq("state", "dead").order("created_at", { ascending: false }).limit(20),
  ]);
  return { opportunities: o.data ?? [], scholarships: s.data ?? [], programs: p.data ?? [], dead_jobs: dead.data ?? [] };
});
