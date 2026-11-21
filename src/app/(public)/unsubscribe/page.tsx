import { serverEnv } from "@/lib/env";
import { verifyUnsubscribe } from "@/modules/notifications/schedule";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Unsubscribe" };
export const dynamic = "force-dynamic";

export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ token?: string; done?: string }> }) {
  const { token, done } = await searchParams;
  const { locale } = await getT();
  const sq = locale === "sq";
  const parsed = token ? verifyUnsubscribe(token, serverEnv().UNSUBSCRIBE_SECRET) : null;
  return (
    <main className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-xl font-semibold text-navy-900">Pathway 2028</h1>
      {done ? (
        <p role="status" className="mt-4 text-ok">{sq ? "U çregjistrove. Mund ta ndryshosh te Cilësimet." : "You're unsubscribed. You can change this any time in Settings."}</p>
      ) : !parsed ? (
        <p className="mt-4 text-bad">{sq ? "Linku i çregjistrimit është i pavlefshëm." : "This unsubscribe link is invalid."}</p>
      ) : (
        <form method="post" action="/api/unsubscribe" className="mt-6">
          <input type="hidden" name="token" value={token} />
          <p className="text-sm text-ink-muted">{parsed.scope === "digest" ? (sq ? "Ndalo përmbledhjet javore me email?" : "Stop weekly recap emails?") : (sq ? "Ndalo të gjitha email-et?" : "Stop all emails?")}</p>
          <button className="mt-4 min-h-11 rounded-lg bg-brand px-4 text-sm font-medium text-white">{sq ? "Konfirmo" : "Confirm unsubscribe"}</button>
        </form>
      )}
    </main>
  );
}
