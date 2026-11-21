import { cronRoute } from "@/lib/api/cron";
import { runDeadlineReminders, dispatchPending, runDigestCron, runChangeNotifications } from "@/modules/notifications/service";
import { expireStaleRecords, runJobs, scheduleSourceChecks } from "@/modules/jobs/worker";
import { todayIn } from "@/modules/shared/dates";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export const GET = cronRoute("daily", async () => {
  const expired = await expireStaleRecords(todayIn("Europe/Pristina"));
  const reminders = await runDeadlineReminders();
  // Backup path when only the free Vercel daily cron is active (08:15 UTC = after the 09:00-local
  // default in winter, 10:15 in summer). Idempotent: a recap is generated once per user per week.
  const digests = await runDigestCron();
  const changes = await runChangeNotifications();
  const sources = await scheduleSourceChecks();
  const jobs = (await runJobs(5)).length;
  const deliveries = await dispatchPending();
  return { expired, reminders, digests, changes, sources, jobs, deliveries };
});
