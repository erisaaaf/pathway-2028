import "server-only";
import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { ConfigError, serverEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

/** Cron endpoints are rejected unless they carry `Authorization: Bearer <CRON_SECRET>` (Doc 12 §6). */
export function cronRoute(name: string, fn: () => Promise<unknown>) {
  return async (req: NextRequest) => {
    const header = req.headers.get("authorization") ?? "";
    let secret: string;
    try {
      secret = serverEnv().CRON_SECRET;
    } catch (e) {
      if (e instanceof ConfigError) return NextResponse.json({ error: { code: "NOT_CONFIGURED", message: "Scheduled jobs are not configured." } }, { status: 503 });
      throw e;
    }
    const expected = `Bearer ${secret}`;
    const a = Buffer.from(header);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      logger.warn("cron_unauthorized", { name });
      return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Invalid cron credentials." } }, { status: 401 });
    }
    const started = Date.now();
    try {
      const result = await fn();
      logger.info("cron_completed", { name, ms: Date.now() - started, result: result as Record<string, unknown> });
      return NextResponse.json({ data: result });
    } catch (e) {
      logger.error("cron_failed", { name, err: e });
      return NextResponse.json({ error: { code: "JOB_FAILED", message: "Job failed; see logs." } }, { status: 500 });
    }
  };
}
