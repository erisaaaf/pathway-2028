"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { api } from "@/components/client";
import { Card, SectionTitle, inputClass, Button } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/** Dream / Target / Realistic / Undecided — the student's own categorization with a reason. */
export function CategoryPicker({ universityId, current, reason, t }: { universityId: string; current: string | null; reason: string | null; t: Dictionary }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [cat, setCat] = useState(current ?? "undecided");
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <Card>
      <SectionTitle>{t.universities.category}</SectionTitle>
      <div role="radiogroup" aria-label={t.universities.category} className="grid grid-cols-2 gap-2">
        {(["dream", "target", "realistic", "undecided"] as const).map((c) => (
          <button key={c} type="button" role="radio" aria-checked={cat === c} onClick={() => setCat(c)}
            className={`min-h-10 rounded-lg border text-sm ${cat === c ? "border-brand bg-brand-soft font-medium text-brand-dark" : "border-paper-line"}`}>
            {t.universities[c]}
          </button>
        ))}
      </div>
      <form className="mt-3 space-y-2" onSubmit={(e) => {
        e.preventDefault();
        const note = String(new FormData(e.currentTarget).get("note") ?? "");
        start(async () => {
          try {
            await api("/saved-items", { method: "POST", body: { item_type: "university", item_id: universityId, category: cat, user_notes: note || null } });
            setMsg("✓");
            router.refresh();
          } catch (err) { setMsg((err as Error).message); }
        });
      }}>
        <label htmlFor="cat-note" className="sr-only">{t.saved.notes}</label>
        <textarea id="cat-note" name="note" defaultValue={reason ?? ""} placeholder={t.saved.notes} rows={2} className={`${inputClass} py-2`} />
        <div className="flex items-center gap-2"><Button size="sm" type="submit" disabled={pending}>{t.common.save}</Button>{msg && <span role="status" className="text-xs">{msg}</span>}</div>
      </form>
      <p className="mt-2 text-xs text-ink-faint">Ask the assistant to explain which category fits and why.</p>
    </Card>
  );
}
