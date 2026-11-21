import { pageContext } from "@/lib/page";
import { Card, Field, PageHeader, SectionTitle, inputClass } from "@/components/ui";
import { JsonForm } from "@/components/client";
import { PushToggle } from "./push";

export const metadata = { title: "Notification settings" };

export default async function NotificationSettings() {
  const { supabase, user, t } = await pageContext();
  const { data: n } = await supabase.from("notification_preferences").select("*").eq("user_id", user.id).single();
  const np = n ?? {};
  const check = (name: string, label: string) => (
    <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name={name} defaultChecked={!!np[name]} className="h-4 w-4" />{label}</label>
  );
  return (
    <>
      <PageHeader title={t.settings.notifications} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <JsonForm path="/me/notification-preferences" method="PATCH" submitLabel={t.common.save}>
            <SectionTitle>{t.settings.email}</SectionTitle>
            {check("email_enabled", t.settings.email)}
            {check("in_app_enabled", "In-app")}
            {check("deadline_alerts", t.settings.deadlineAlerts)}
            {check("opportunity_alerts", t.settings.opportunityAlerts)}
            <SectionTitle>{t.settings.digest}</SectionTitle>
            {check("weekly_digest_email", `${t.settings.digest} — email`)}
            {check("weekly_digest_push", `${t.settings.digest} — push`)}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t.settings.digestDay} htmlFor="dd"><select id="dd" name="digest_day" defaultValue={np.digest_day ?? "sun"} className={inputClass}>{Object.entries(t.settings.days).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <Field label={t.settings.digestHour} htmlFor="dh"><input id="dh" name="digest_hour" type="number" min={0} max={23} data-kind="number" defaultValue={np.digest_hour ?? 9} className={inputClass} /></Field>
              <Field label={`${t.settings.quietHours} (start)`} htmlFor="qs"><input id="qs" name="quiet_hours.start" type="time" data-kind="nullable" defaultValue={np.quiet_hours?.start ?? ""} className={inputClass} /></Field>
              <Field label={`${t.settings.quietHours} (end)`} htmlFor="qe"><input id="qe" name="quiet_hours.end" type="time" data-kind="nullable" defaultValue={np.quiet_hours?.end ?? ""} className={inputClass} /></Field>
              <Field label={t.settings.minRelevance} htmlFor="mr"><input id="mr" name="min_relevance" type="number" min={0} max={100} data-kind="number" defaultValue={np.min_relevance ?? 30} className={inputClass} /></Field>
            </div>
            {check("digest_paused", t.settings.pause)}
          </JsonForm>
        </Card>
        <Card>
          <SectionTitle>{t.settings.push}</SectionTitle>
          <p className="mb-3 text-sm text-ink-muted">{t.settings.pushExplain}</p>
          <PushToggle vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} enabled={!!np.push_enabled} t={t.settings} />
        </Card>
      </div>
    </>
  );
}
