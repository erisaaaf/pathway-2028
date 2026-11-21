import Link from "next/link";
import { notFound } from "next/navigation";
import { pageContext } from "@/lib/page";
import { formatDate } from "@/lib/i18n";
import { Card, EmptyState, PageHeader, SectionTitle } from "@/components/ui";
import { DeadlineIndicator, VerificationBadge } from "@/components/trust";
import type { DigestItem, DigestSummary } from "@/modules/notifications/digest";
import { uuid } from "@/lib/validation/schemas";

const PATH = { opportunity: "/opportunities", scholarship: "/scholarships", program: "/programs" } as const;

export default async function Report({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, user, t, locale, today } = await pageContext();
  const { data: r } = await supabase.from("weekly_reports").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!r) notFound();
  if (!r.read_at) await supabase.from("weekly_reports").update({ read_at: new Date().toISOString() }).eq("id", id);
  const s = r.summary as DigestSummary;
  const List = ({ title, items }: { title: string; items: DigestItem[] }) => items.length ? (
    <Card>
      <SectionTitle>{title}</SectionTitle>
      <ul className="divide-y divide-paper-line">
        {items.map((i) => (
          <li key={i.id} className="py-2.5">
            <Link href={`${PATH[i.kind]}/${i.id}`} className="font-medium text-navy-900 hover:underline">{i.title}</Link>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <span>{i.provider}</span><VerificationBadge status={i.verification} t={t} />
              <DeadlineIndicator deadline={i.deadline} today={today} t={t} locale={locale} />
              {i.url && <a href={i.url} target="_blank" rel="noopener noreferrer nofollow" className="text-brand">{t.common.officialSource} ↗</a>}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  ) : null;
  return (
    <>
      <Link href="/notifications" className="mb-3 inline-block text-sm text-brand">← {t.notifications.title}</Link>
      <PageHeader title={t.dashboard.weeklyRecap} subtitle={`${formatDate(s.period.start, locale)} – ${formatDate(s.period.end, locale)}${r.is_preview ? " · preview" : ""}`} />
      <div className="space-y-4">
        {s.isEmpty && <EmptyState title={t.dashboard.noNew} />}
        {s.nextSteps.length > 0 && <Card><SectionTitle>{t.dashboard.nextActions}</SectionTitle><ol className="list-decimal space-y-1 pl-5 text-sm">{s.nextSteps.map((n) => <li key={n}>{n}</li>)}</ol></Card>}
        <List title={t.opportunities.title} items={s.newOpportunities} />
        <List title={t.scholarships.title} items={s.newScholarships} />
        <List title={t.universities.programs} items={s.newPrograms} />
        {s.changes.length > 0 && (
          <Card><SectionTitle>{t.verification.updated}</SectionTitle>
            <ul className="space-y-1 text-sm">{s.changes.map((c, i) => <li key={i}><Link href={`${PATH[c.kind]}/${c.itemId}`} className="text-brand">{c.title}</Link> — {c.field}: {JSON.stringify(c.oldValue)} → {JSON.stringify(c.newValue)}</li>)}</ul>
          </Card>
        )}
        <List title={`${t.dashboard.upcomingDeadlines} (7)`} items={s.deadlines.within7} />
        <List title={`${t.dashboard.upcomingDeadlines} (14)`} items={s.deadlines.within14} />
        <List title={`${t.dashboard.upcomingDeadlines} (30)`} items={s.deadlines.within30} />
        {s.tasksDue.length > 0 && <Card><SectionTitle>{t.applications.tasks}</SectionTitle><ul className="space-y-1 text-sm">{s.tasksDue.map((x) => <li key={x.id}>{x.title} — {x.applicationName} ({formatDate(x.dueAt, locale)})</li>)}</ul></Card>}
        <p className="text-sm text-ink-muted">{t.dashboard.roadmapProgress}: {s.roadmap.completed}/{s.roadmap.total}{s.roadmap.nextMilestone ? ` · ${t.dashboard.nextMilestone}: ${s.roadmap.nextMilestone}` : ""}</p>
      </div>
    </>
  );
}
