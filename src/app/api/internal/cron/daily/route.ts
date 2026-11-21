import { cronRoute } from "@/lib/api/cron";
import { runDeadlineReminders, dispatchPending } from "@/modules/notifications/service";
import { expireStaleRecords } from "@/modules/jobs/worker";
import { todayIn } from "@/modules/shared/dates";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export const GET = cronRoute("daily", async () => {
  const expired = await expireStaleRecords(todayIn("Europe/Pristina"));
  const reminders = await runDeadlineReminders();
  const deliveries = await dispatchPending();
  return { expired, reminders, deliveries };
});
