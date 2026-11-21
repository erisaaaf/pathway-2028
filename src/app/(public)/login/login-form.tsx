"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { Button, Field, inputClass } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export function LoginForm({ next, t }: { next: string; t: Dictionary["auth"] }) {
  const router = useRouter();
  const [mode, setMode] = useState<"link" | "password">("link");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    setError(null);
    setState("sending");
    const supabase = createBrowserSupabase();
    if (mode === "link") {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`, shouldCreateUser: true },
      });
      if (error) { setError(error.message); setState("idle"); } else setState("sent");
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password: String(f.get("password") ?? "") });
      if (error) { setError(error.message); setState("idle"); } else router.replace(next);
    }
  }

  if (state === "sent") return <p role="status" className="mt-6 rounded-lg bg-ok-soft px-3 py-3 text-sm text-ok">{t.sent}</p>;
  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <Field label={t.email} htmlFor="email">
        <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      {mode === "password" && (
        <Field label={t.password} htmlFor="password">
          <input id="password" name="password" type="password" autoComplete="current-password" required minLength={8} className={inputClass} />
        </Field>
      )}
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      <Button type="submit" className="w-full" disabled={state === "sending"}>{state === "sending" ? "…" : mode === "link" ? t.send : t.signInPassword}</Button>
      <button type="button" className="w-full text-center text-sm text-brand hover:underline" onClick={() => setMode(mode === "link" ? "password" : "link")}>
        {mode === "link" ? t.usePassword : t.useLink}
      </button>
    </form>
  );
}
