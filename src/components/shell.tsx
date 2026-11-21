"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { LanguageSwitcher } from "./client";
import { cx } from "./ui";

type NavItem = { href: string; label: string; icon: string };

export function AppShell({ t, locale, unread, isAdmin, children }: { t: Dictionary; locale: "en" | "sq"; unread: number; isAdmin: boolean; children: React.ReactNode }) {
  const path = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const primary: NavItem[] = [
    { href: "/dashboard", label: t.nav.dashboard, icon: "⌂" },
    { href: "/universities", label: t.nav.universities, icon: "🏛" },
    { href: "/scholarships", label: t.nav.scholarships, icon: "€" },
    { href: "/opportunities", label: t.nav.opportunities, icon: "✦" },
    { href: "/saved", label: t.nav.saved, icon: "☆" },
    { href: "/applications", label: t.nav.applications, icon: "☑" },
    { href: "/roadmap", label: t.nav.roadmap, icon: "↗" },
    { href: "/assistant", label: t.nav.assistant, icon: "✉" },
    { href: "/documents", label: t.nav.documents, icon: "🗎" },
    { href: "/notifications", label: t.nav.notifications, icon: "🔔" },
    { href: "/settings/profile", label: t.nav.profile, icon: "◉" },
    { href: "/settings/preferences", label: t.nav.settings, icon: "⚙" },
    ...(isAdmin ? [{ href: "/admin", label: t.nav.admin, icon: "⛭" }] : []),
  ];
  const active = (href: string) => path === href || path.startsWith(href + "/") || (href === "/settings/preferences" && path.startsWith("/settings/") && !path.startsWith("/settings/profile"));
  const bottom: NavItem[] = [
    { href: "/dashboard", label: t.nav.home, icon: "⌂" },
    { href: "/opportunities", label: t.nav.explore, icon: "✦" },
    { href: "/saved", label: t.nav.saved, icon: "☆" },
    { href: "/assistant", label: t.nav.assistant, icon: "✉" },
    { href: "/settings/profile", label: t.nav.profile, icon: "◉" },
  ];

  return (
    <div className="min-h-dvh bg-paper">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">{t.nav.skip}</a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-navy-800 bg-navy-950 text-white lg:flex">
        <Link href="/dashboard" className="flex items-center gap-2 px-5 py-5">
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-sm font-bold">P</span>
          <span className="font-semibold tracking-tight">Pathway 2028</span>
        </Link>
        <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 pb-4">
          <ul className="space-y-0.5">
            {primary.map((n) => (
              <li key={n.href}>
                <Link href={n.href} aria-current={active(n.href) ? "page" : undefined}
                  className={cx("flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors", active(n.href) ? "bg-navy-800 font-medium text-white" : "text-white/75 hover:bg-navy-900 hover:text-white")}>
                  <span aria-hidden className="w-5 text-center">{n.icon}</span>
                  <span className="flex-1">{n.label}</span>
                  {n.href === "/notifications" && unread > 0 && <span className="rounded-full bg-accent px-1.5 text-xs font-semibold text-navy-950">{unread}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <form action="/auth/signout" method="post" className="border-t border-navy-800 p-3">
          <button className="min-h-10 w-full rounded-lg px-3 text-left text-sm text-white/70 hover:bg-navy-900 hover:text-white">{t.nav.signOut}</button>
        </form>
      </aside>

      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-paper-line bg-white/95 backdrop-blur lg:ml-64">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link href="/dashboard" className="flex items-center gap-2 lg:hidden">
            <span aria-hidden className="grid h-7 w-7 place-items-center rounded-md bg-navy-900 text-xs font-bold text-white">P</span>
            <span className="text-sm font-semibold text-navy-900">Pathway 2028</span>
          </Link>
          <form action="/universities" className="hidden flex-1 md:block" role="search">
            <label htmlFor="global-q" className="sr-only">{t.common.search}</label>
            <input id="global-q" name="q" placeholder={t.universities.searchPlaceholder} className="h-9 w-full max-w-md rounded-lg border border-paper-line bg-paper px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30" />
          </form>
          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitcher locale={locale} label={t.settings.language} />
            <Link href="/notifications" className="relative grid h-9 w-9 place-items-center rounded-lg hover:bg-paper" aria-label={`${t.nav.notifications}${unread ? ` (${unread})` : ""}`}>
              <span aria-hidden>🔔</span>
              {unread > 0 && <span aria-hidden className="absolute right-1 top-1 h-2 w-2 rounded-full bg-accent" />}
            </Link>
            <button className="grid h-9 w-9 place-items-center rounded-lg hover:bg-paper lg:hidden" aria-expanded={moreOpen} aria-controls="more-menu" onClick={() => setMoreOpen((v) => !v)} aria-label={t.nav.more}>☰</button>
          </div>
        </div>
      </header>

      {moreOpen && (
        <div id="more-menu" className="fixed inset-0 z-40 bg-navy-950/40 lg:hidden" onClick={() => setMoreOpen(false)}>
          <nav aria-label={t.nav.more} className="absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto rounded-t-2xl bg-white p-4 pb-8" onClick={(e) => e.stopPropagation()}>
            <ul className="grid grid-cols-2 gap-2">
              {primary.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} onClick={() => setMoreOpen(false)} className={cx("flex min-h-12 items-center gap-2 rounded-lg border border-paper-line px-3 text-sm", active(n.href) && "border-brand bg-brand-soft")}>
                    <span aria-hidden>{n.icon}</span>{n.label}
                  </Link>
                </li>
              ))}
              <li className="col-span-2">
                <form action="/auth/signout" method="post"><button className="min-h-12 w-full rounded-lg border border-paper-line text-sm">{t.nav.signOut}</button></form>
              </li>
            </ul>
          </nav>
        </div>
      )}

      <div className="lg:pl-64">
        <main id="main" className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">{children}</main>
      </div>

      {/* Mobile bottom navigation */}
      <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-30 border-t border-paper-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="grid grid-cols-5">
          {bottom.map((n) => (
            <li key={n.href}>
              <Link href={n.href} aria-current={active(n.href) ? "page" : undefined} className={cx("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]", active(n.href) ? "font-semibold text-brand" : "text-ink-muted")}>
                <span aria-hidden className="text-base">{n.icon}</span>{n.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
