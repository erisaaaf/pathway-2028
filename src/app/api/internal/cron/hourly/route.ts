import { cronRoute } from "@/lib/api/cron";
import { runDigestCron, runDeadlineReminders, runChangeNotifications, dispatchPending } from "@/modules/notifications/service";
import { runJobs, scheduleSourceChecks } from "@/modules/jobs/worker";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Hourly: due digests (per-user local Sunday), change alerts, deliveries, queued jobs. */
export const GET = cronRoute("hourly", async () => {
  const digests = await runDigestCron();
  const changes = await runChangeNotifications();
  const sources = await scheduleSourceChecks();
  const jobs = await runJobs(5);
  const deliveries = await dispatchPending();
  return { digests, changes, sources, jobs: jobs.length, deliveries };
});
