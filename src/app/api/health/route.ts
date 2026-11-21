import { NextResponse } from "next/server";
import { isConfigured } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Operational status without secrets or configuration details (Doc 12 §7). */
export async function GET() {
  const checks: Record<string, "ok" | "fail" | "unconfigured"> = { app: "ok", database: "unconfigured" };
  if (isConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { error } = await createServiceClient().from("countries").select("iso2", { head: true, count: "exact" });
      checks.database = error ? "fail" : "ok";
    } catch {
      checks.database = "fail";
    }
  }
  const healthy = Object.values(checks).every((v) => v === "ok");
  return NextResponse.json({ status: healthy ? "ok" : "degraded", checks, time: new Date().toISOString() }, { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
