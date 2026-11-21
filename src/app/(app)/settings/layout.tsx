import Link from "next/link";
import { getT } from "@/lib/i18n/server";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getT();
  const tabs = [["/settings/profile", t.nav.profile], ["/settings/preferences", t.settings.preferences], ["/settings/notifications", t.settings.notifications], ["/settings/privacy", t.settings.privacy]] as const;
  return (
    <>
      <nav aria-label={t.settings.title} className="-mx-4 mb-5 overflow-x-auto px-4">
        <ul className="flex gap-2">{tabs.map(([href, label]) => <li key={href}><Link href={href} className="inline-flex min-h-9 items-center whitespace-nowrap rounded-full border border-paper-line bg-white px-3 text-sm hover:border-brand">{label}</Link></li>)}</ul>
      </nav>
      {children}
    </>
  );
}
