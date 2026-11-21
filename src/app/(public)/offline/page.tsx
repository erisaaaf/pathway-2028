export const metadata = { title: "Offline" };
export const dynamic = "force-static";

export default function Offline() {
  return (
    <main className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-xl font-semibold text-navy-900">Pathway 2028</h1>
      <p className="mt-3 text-sm text-ink-muted">You&apos;re offline. Some information may be out of date. / Je offline. Disa informacione mund të jenë të vjetruara.</p>
      <a href="/dashboard" className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-medium text-white">Retry / Provo përsëri</a>
    </main>
  );
}
