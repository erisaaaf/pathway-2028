import { cronRoute } from "@/lib/api/cron";
import { runJobs } from "@/modules/jobs/worker";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
export const GET = cronRoute("jobs", async () => ({ processed: await runJobs(10) }));
export const POST = GET;
