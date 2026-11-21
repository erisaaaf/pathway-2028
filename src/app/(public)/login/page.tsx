import { getT } from "@/lib/i18n/server";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { t } = await getT();
  const sp = await searchParams;
  // Only allow same-site relative redirects (prevents open redirect).
  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/dashboard";
  return (
    <main className="grid min-h-dvh place-items-center bg-navy-950 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl sm:p-8">
        <div className="mb-6 flex items-center gap-2">
          <span aria-hidden className="grid h-9 w-9 place-items-center rounded-lg bg-brand font-bold text-white">P</span>
          <span className="text-lg font-semibold text-navy-900">Pathway 2028</span>
        </div>
        <h1 className="text-xl font-semibold text-navy-900">{t.auth.title}</h1>
        <p className="mt-1 text-sm text-ink-muted">{t.auth.subtitle}</p>
        {sp.error && <p role="alert" className="mt-4 rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">{t.errors.sessionExpired}</p>}
        <LoginForm next={next} t={t.auth} />
        <p className="mt-6 text-xs text-ink-faint">{t.auth.privacy}</p>
      </div>
    </main>
  );
}
