"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { api } from "@/components/client";
import { inputClass } from "@/components/ui";

/** Only valid transitions are offered; the server re-validates. Submission is user-confirmed. */
export function StatusSelect({ id, current, options, label, confirmSubmitted }: { id: string; current: string; options: Array<[string, string]>; label: string; confirmSubmitted: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <label htmlFor="status" className="text-sm font-medium text-navy-900">{label}</label>
      <select id="status" className={`${inputClass} mt-1`} defaultValue={current} disabled={pending}
        onChange={(e) => {
          const next = e.target.value;
          if (next === "submitted" && !window.confirm(confirmSubmitted)) { e.target.value = current; return; }
          setError(null);
          start(async () => {
            try { await api(`/applications/${id}`, { method: "PATCH", body: { status: next } }); router.refresh(); }
            catch (err) { setError((err as Error).message); e.target.value = current; }
          });
        }}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      {error && <p role="alert" className="mt-1 text-xs text-bad">{error}</p>}
    </div>
  );
}
