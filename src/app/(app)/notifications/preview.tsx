"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/client";
import { Button } from "@/components/ui";

export function PreviewButton({ label, testLabel }: { label: string; testLabel: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async (send_test: boolean) => {
    setBusy(true); setErr(null);
    try {
      const r = await api<{ id: string }>("/reports/weekly/preview", { method: "POST", body: { send_test } });
      router.push(`/notifications/reports/${r.id}`);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" onClick={() => run(false)} disabled={busy}>{label}</Button>
      <Button size="sm" variant="secondary" onClick={() => run(true)} disabled={busy}>{testLabel}</Button>
      {err && <p role="alert" className="w-full text-xs text-bad">{err}</p>}
    </div>
  );
}
