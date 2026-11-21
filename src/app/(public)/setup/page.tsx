export const metadata = { title: "Setup required" };

const VARS = [
  ["NEXT_PUBLIC_SUPABASE_URL", "Supabase project URL (or http://127.0.0.1:54321 for `supabase start`)"],
  ["NEXT_PUBLIC_SUPABASE_ANON_KEY", "Supabase anon (public) key"],
  ["SUPABASE_SERVICE_ROLE_KEY", "Service role key — server only, never NEXT_PUBLIC"],
  ["CRON_SECRET", "Random string ≥ 32 chars protecting scheduled job endpoints"],
  ["UNSUBSCRIBE_SECRET", "Random string ≥ 32 chars signing unsubscribe links"],
  ["ANTHROPIC_API_KEY", "Optional — enables the AI assistant"],
  ["RESEND_API_KEY / EMAIL_PROVIDER=resend", "Optional — real email delivery (console logging otherwise)"],
  ["NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY", "Optional — web push (generate with `npx web-push generate-vapid-keys`)"],
];

export default function SetupPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-2xl font-semibold text-navy-900">Pathway 2028 needs configuration</h1>
      <p className="mt-2 text-sm text-ink-muted">
        The database connection is not configured. Copy <code>.env.example</code> to <code>.env.local</code>, fill in the values below, apply the migrations in
        <code> supabase/migrations</code>, and restart the server. See <code>docs/DEPLOYMENT.md</code>.
      </p>
      <ul className="mt-6 space-y-3">
        {VARS.map(([k, v]) => (
          <li key={k} className="rounded-lg border border-paper-line bg-white p-3 text-sm">
            <code className="font-semibold text-navy-900">{k}</code>
            <p className="text-ink-muted">{v}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
