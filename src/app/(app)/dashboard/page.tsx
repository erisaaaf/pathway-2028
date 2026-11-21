import Link from "next/link";
import { pageContext } from "@/lib/page";
import { fmt, formatDate } from "@/lib/i18n";
import { Card, EmptyState, LinkButton, PageHeader, Progress, SectionTitle } from "@/components/ui";
import { DeadlineIndicator, VerificationBadge, FundingBadge } from "@/components/trust";
import { loadProfileBundle, profileCompletion, profileGaps } from "@/modules/profile/service";
import { daysBetween } from "@/modules/shared/dates";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const { supabase, user, t, locale, today } = await pageContext();
  const bundle = await loadProfileBundle(supabase, user.id);
  const completion = profileCompletion(bundle);
  const gaps = profileGaps(bundle, locale);
  const horizon = new Date(Date.parse(today) + 60 * 86_400_000).toISOString().slice(0, 10);

  const [saved, apps, fresh, report, milestones] = await Promise.all([
    supabase.from("saved_items").select("university_id, program_id, scholarship_id, opportunity_id, opportunities(id,title,deadline_at,verification_status), scholarships(id,title,deadline_at,verification_status,funding_type)").eq("user_id", user.id),
    supabase.from("applications").select("id, application_name, status, deadline_at").eq("user_id", user.id).not("status", "in", "(rejected,withdrawn)").order("deadline_at", { ascending: true, nullsFirst: false }),
    supabase.from("opportunities").select("id, title, provider_name, deadline_at, verification_status, funding_type, category_code").not("verification_status", "in", "(expired,rejected)").order("first_seen_at", { ascending: false }).limit(5),
    supabase.from("weekly_reports").select("id, week_end, generated_at, read_at").eq("user_id", user.id).eq("is_preview", false).order("week_end", { ascending: false }).limit(1),
    supabase.from("roadmap_milestones").select("title, status, target_date, phase").eq("user_id", user.id).neq("status", "dismissed").order("target_date"),
  ]);

  const s = (saved.data ?? []) as any[];
  const deadlines = [
    ...s.flatMap((x) => [x.opportunities, x.scholarships]).filter(Boolean).map((i: any) => ({ id: i.id, title: i.title, deadline: i.deadline_at, href: `/${i.funding_type !== undefined ? "scholarships" : "opportunities"}/${i.id}` })),
    ...(apps.data ?? []).map((a) => ({ id: a.id, title: a.application_name, deadline: a.deadline_at, href: `/applications/${a.id}` })),
  ].filter((d) => d.deadline && d.deadline >= today && d.deadline <= horizon).sort((a, b) => a.deadline!.localeCompare(b.deadline!)).filter((d, i, arr) => arr.findIndex((x) => x.title === d.title && x.deadline === d.deadline) === i).slice(0, 6);

  const ms = milestones.data ?? [];
  const done = ms.filter((m) => m.status === "done").length;
  const next = ms.find((m) => m.status !== "done");
  const name = bundle.profile.display_name?.split(" ")[0];
  const intake = `${t.profile.intakes[(bundle.profile.target_intake ?? "fall") as keyof typeof t.profile.intakes]} ${bundle.profile.target_year}`;

  const nextActions: Array<{ text: string; href: string }> = [];
  if (deadlines[0]) nextActions.push({ text: `${deadlines[0].title} — ${formatDate(deadlines[0].deadline, locale)}`, href: deadlines[0].href });
  for (const g of gaps.slice(0, 2)) nextActions.push({ text: g, href: "/settings/profile" });
  if (next) nextActions.push({ text: `${t.dashboard.nextMilestone}: ${next.title}`, href: "/roadmap" });

  const stats = [
    { label: t.dashboard.savedUniversities, value: s.filter((x) => x.university_id || x.program_id).length, href: "/saved" },
    { label: t.dashboard.matchingScholarships, value: s.filter((x) => x.scholarship_id).length, href: "/saved" },
    { label: t.dashboard.activeOpportunities, value: (apps.data ?? []).length, href: "/applications" },
    { label: t.dashboard.upcomingDeadlines, value: deadlines.length, href: "#deadlines" },
  ];

  return (
    <>
      <PageHeader
        title={`${t.dashboard.greeting}${name ? `, ${name}` : ""}`}
        subtitle={`${t.dashboard.target}: ${intake}`}
        actions={<><LinkButton href="/opportunities" variant="secondary">{t.dashboard.exploreOpportunities}</LinkButton><LinkButton href="/assistant">{t.dashboard.askAssistant}</LinkButton></>}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle>{t.dashboard.nextActions}</SectionTitle>
          {nextActions.length ? (
            <ol className="space-y-2">
              {nextActions.map((a, i) => (
                <li key={i}><Link href={a.href} className="flex items-start gap-3 rounded-lg border border-paper-line p-3 text-sm hover:border-brand"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand-dark">{i + 1}</span><span>{a.text}</span></Link></li>
              ))}
            </ol>
          ) : <p className="text-sm text-ink-muted">{t.dashboard.noNew}</p>}
        </Card>
        <Card>
          <SectionTitle>{t.dashboard.profileCompletion}</SectionTitle>
          <Progress value={completion} label={fmt(t.profile.completion, { n: completion })} />
          {completion < 80 && <p className="mt-3 text-sm text-ink-muted">{t.dashboard.completeProfile} <Link href="/settings/profile" className="text-brand underline">{t.nav.profile}</Link></p>}
          <div className="mt-5">
            <SectionTitle>{t.dashboard.roadmapProgress}</SectionTitle>
            <Progress value={ms.length ? (done / ms.length) * 100 : 0} label={fmt(t.roadmap.progress, { done, total: ms.length })} />
            {next && <p className="mt-2 text-sm"><span className="text-ink-muted">{t.dashboard.nextMilestone}:</span> {next.title}{next.target_date && <> · {formatDate(next.target_date, locale)}</>}</p>}
          </div>
        </Card>
      </div>

      <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((st) => (
          <li key={st.label}><Link href={st.href} className="block rounded-card border border-paper-line bg-white p-4 shadow-card hover:border-brand"><p className="text-2xl font-semibold text-navy-900">{st.value}</p><p className="text-xs text-ink-muted">{st.label}</p></Link></li>
        ))}
      </ul>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle><span id="deadlines">{t.dashboard.upcomingDeadlines}</span></SectionTitle>
          {deadlines.length ? (
            <ul className="divide-y divide-paper-line">
              {deadlines.map((d) => (
                <li key={d.id + d.href} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <Link href={d.href} className="text-sm font-medium text-navy-900 hover:underline">{d.title}</Link>
                  <DeadlineIndicator deadline={d.deadline} today={today} t={t} locale={locale} />
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-muted">{t.dashboard.noDeadlines}</p>}
        </Card>
        <Card>
          <SectionTitle action={<Link href="/opportunities?sort=newest" className="text-sm text-brand">{t.dashboard.viewAll}</Link>}>{t.dashboard.newOpportunities}</SectionTitle>
          {(fresh.data ?? []).length ? (
            <ul className="divide-y divide-paper-line">
              {(fresh.data ?? []).map((o) => (
                <li key={o.id} className="py-2.5">
                  <Link href={`/opportunities/${o.id}`} className="text-sm font-medium text-navy-900 hover:underline">{o.title}</Link>
                  <div className="mt-1 flex flex-wrap gap-1.5"><VerificationBadge status={o.verification_status} t={t} /><FundingBadge type={o.funding_type} t={t} />{o.deadline_at && <span className="text-xs text-ink-muted">{daysBetween(today, o.deadline_at) >= 0 ? formatDate(o.deadline_at, locale) : t.deadline.closed}</span>}</div>
                </li>
              ))}
            </ul>
          ) : <EmptyState title={t.dashboard.noNew} />}
        </Card>
        <Card>
          <SectionTitle action={<Link href="/applications" className="text-sm text-brand">{t.dashboard.viewAll}</Link>}>{t.dashboard.applicationProgress}</SectionTitle>
          {(apps.data ?? []).length ? (
            <ul className="space-y-2">
              {(apps.data ?? []).slice(0, 5).map((a) => (
                <li key={a.id}><Link href={`/applications/${a.id}`} className="flex items-center justify-between gap-2 rounded-lg border border-paper-line px-3 py-2 text-sm hover:border-brand"><span className="truncate">{a.application_name}</span><span className="shrink-0 text-xs text-ink-muted">{t.applications.statuses[a.status as keyof typeof t.applications.statuses]}</span></Link></li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-muted">{t.applications.empty}</p>}
        </Card>
        <Card>
          <SectionTitle action={<Link href="/notifications" className="text-sm text-brand">{t.dashboard.viewAll}</Link>}>{t.dashboard.weeklyRecap}</SectionTitle>
          {report.data?.[0] ? (
            <Link href={`/notifications/reports/${report.data[0].id}`} className="block rounded-lg border border-paper-line p-3 text-sm hover:border-brand">
              {t.dashboard.weeklyRecap} · {formatDate(report.data[0].week_end, locale)} {!report.data[0].read_at && <span className="ml-1 rounded-full bg-accent-soft px-2 text-xs">new</span>}
            </Link>
          ) : <p className="text-sm text-ink-muted">{t.notifications.preview}: <Link href="/notifications" className="text-brand underline">{t.nav.notifications}</Link></p>}
        </Card>
      </div>
    </>
  );
}
