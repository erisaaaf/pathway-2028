"use client";
import { useState } from "react";
import { api } from "@/components/client";
import { Button, inputClass } from "@/components/ui";

export function DeleteAccount({ label, confirmLabel }: { label: string; confirmLabel: string }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <label className="flex-1 text-sm"><span className="mb-1 block text-ink-muted">{confirmLabel}</span><input value={text} onChange={(e) => setText(e.target.value)} className={inputClass} autoComplete="off" /></label>
      <Button variant="danger" disabled={text !== "DELETE" || busy} onClick={async () => {
        setBusy(true); setErr(null);
        try { await api("/me/account", { method: "DELETE", body: { confirm: "DELETE" } }); window.location.href = "/login"; }
        catch (e) { setErr((e as Error).message); setBusy(false); }
      }}>{label}</Button>
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}
    </div>
  );
}
