import Link from "next/link";
import { pageContext } from "@/lib/page";
import { formatDate } from "@/lib/i18n";
import { Badge, Card, EmptyState, PageHeader, SectionTitle } from "@/components/ui";
import { ActionButton } from "@/components/client";
import { PreviewButton } from "./preview";

export const metadata = { title: "Notifications" };

export default async function Notifications({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { supabase, user, t, locale } = await pageContext();
  const { filter } = await searchParams;
  let q = supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  if (filter === "unread") q = q.is("read_at", null);
  else if (filter) q = q.eq("type", filter);
  const [{ data: items }, { data: reports }] = await Promise.all([
    q,
    supabase.from("weekly_reports").select("id, week_start, week_end, read_at, is_preview, generated_at").eq("user_id", user.id).order("generated_at", { ascending: false }).limit(12),
  ]);
  const tabs: Array<[string | undefined, string]> = [[undefined, t.common.all], ["unread", t.notifications.unread], ["deadline_changed", t.deadline.urgent], ["weekly_recap", t.notifications.reports]];
  return (
    <>
      <PageHeader title={t.notifications.title} actions={<ActionButton path="/notifications" method="PATCH">{t.notifications.markAllRead}</ActionButton>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <nav aria-label={t.common.filters} className="mb-3 flex flex-wrap gap-2">
            {tabs.map(([k, l]) => <Link key={l} href={k ? `/notifications?filter=${k}` : "/notifications"} aria-current={filter === k ? "page" : undefined} className={`min-h-9 rounded-full border px-3 py-1.5 text-sm ${filter === k ? "border-brand bg-brand-soft text-brand-dark" : "border-paper-line bg-white"}`}>{l}</Link>)}
          </nav>
          {(items ?? []).length === 0 ? <EmptyState title={t.notifications.empty} /> : (
            <ul className="space-y-2">
              {(items ?? []).map((n) => (
                <Card as="li" key={n.id} className={n.read_at ? "opacity-80" : "border-l-4 border-l-brand"}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-navy-900">{n.link_path ? <Link href={n.link_path} className="hover:underline">{n.title}</Link> : n.title}</p>
                      {n.body && <p className="text-xs text-ink-muted">{n.body}</p>}
                      <p className="mt-1 text-xs text-ink-faint">{formatDate(n.created_at, locale, undefined, true)} {n.priority === "high" && <Badge tone="bad" icon="!">{t.deadline.urgent}</Badge>}</p>
                    </div>
                    {!n.read_at && <ActionButton path={`/notifications/${n.id}`} method="PATCH" body={{ read: true }} variant="ghost">{t.notifications.markRead}</ActionButton>}
                  </div>
                </Card>
              ))}
            </ul>
          )}
        </div>
        <aside className="space-y-4">
          <Card>
            <SectionTitle>{t.notifications.reports}</SectionTitle>
            <PreviewButton label={t.notifications.preview} testLabel={t.settings.testEmail} />
            <ul className="mt-3 space-y-2">
              {(reports ?? []).map((r) => (
                <li key={r.id}><Link href={`/notifications/reports/${r.id}`} className="flex items-center justify-between rounded-lg border border-paper-line px-3 py-2 text-sm hover:border-brand">
                  <span>{formatDate(r.week_start, locale)} – {formatDate(r.week_end, locale)}</span>
                  <span className="flex gap-1">{r.is_preview && <Badge>preview</Badge>}{!r.read_at && <Badge tone="accent">new</Badge>}</span>
                </Link></li>
              ))}
            </ul>
            <Link href="/settings/notifications" className="mt-3 inline-block text-sm text-brand">{t.settings.notifications} →</Link>
          </Card>
        </aside>
      </div>
    </>
  );
}
