import Link from "next/link";
import { pageContext } from "@/lib/page";
import { Badge, Card, EmptyState, Field, PageHeader, SectionTitle, inputClass } from "@/components/ui";
import { DeadlineIndicator } from "@/components/trust";
import { JsonForm } from "@/components/client";

export const metadata = { title: "Applications" };

export default async function Applications() {
  const { supabase, user, t, locale, today } = await pageContext();
  const { data } = await supabase.from("applications").select("*, application_tasks(id, status)").eq("user_id", user.id).order("deadline_at", { ascending: true, nullsFirst: false });
  const apps = (data ?? []) as any[];
  const years = [...new Set(apps.map((a) => a.academic_year ?? "—"))].sort();
  return (
    <>
      <PageHeader title={t.applications.title} />
      <Card className="mb-4">
        <details>
          <summary className="cursor-pointer text-sm font-medium text-brand">＋ {t.applications.new}</summary>
          <JsonForm path="/applications" submitLabel={t.common.add} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label={t.applications.name} htmlFor="an"><input id="an" name="application_name" required maxLength={200} className={inputClass} /></Field>
            <Field label={t.common.deadline} htmlFor="ad"><input id="ad" name="deadline_at" type="date" data-kind="nullable" className={inputClass} /></Field>
            <Field label={t.applications.portal} htmlFor="ap"><input id="ap" name="portal_url" type="url" data-kind="nullable" className={inputClass} /></Field>
            <Field label={t.applications.byYear} htmlFor="ay" hint="2027/28"><input id="ay" name="academic_year" data-kind="nullable" className={inputClass} /></Field>
          </JsonForm>
        </details>
      </Card>
      {apps.length === 0 ? <EmptyState title={t.applications.empty} /> : years.map((y) => (
        <section key={y} className="mb-6">
          <SectionTitle>{t.applications.byYear}: {y}</SectionTitle>
          <ul className="grid gap-3 md:grid-cols-2">
            {apps.filter((a) => (a.academic_year ?? "—") === y).map((a) => {
              const tasks = a.application_tasks ?? [];
              const done = tasks.filter((x: any) => x.status === "done").length;
              return (
                <Card as="li" key={a.id}>
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/applications/${a.id}`} className="font-semibold text-navy-900 hover:underline">{a.application_name}</Link>
                    <Badge tone={a.status === "accepted" ? "ok" : a.status === "rejected" ? "bad" : a.status === "submitted" || a.status === "under_review" ? "brand" : "neutral"}>{t.applications.statuses[a.status as keyof typeof t.applications.statuses]}</Badge>
                  </div>
                  <div className="mt-2"><DeadlineIndicator deadline={a.deadline_at} today={today} t={t} locale={locale} /></div>
                  {tasks.length > 0 && <p className="mt-2 text-xs text-ink-muted">{t.applications.tasks}: {done}/{tasks.length}</p>}
                </Card>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
