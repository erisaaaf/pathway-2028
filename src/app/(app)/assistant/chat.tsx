"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/components/client";
import { Badge, Button, cx, inputClass, type Tone } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type Structured = {
  facts?: string[]; recommendations?: string[]; citations?: Array<{ record_id: string; url: string; claim: string }>;
  confidence_label?: keyof Dictionary["assistant"]["confidence"]; known_unknowns?: string[]; suggested_next_steps?: string[];
  related_item_ids?: string[]; profile_update_suggestions?: string[];
};
type Msg = { id: string; role: "user" | "assistant"; content: string; structured?: Structured | null; created_at: string };

const CONF_TONE: Record<string, Tone> = { verified_from_official_source: "ok", supported_but_not_official: "brand", needs_manual_review: "warn", insufficient_evidence: "neutral" };

/** Minimal, safe markdown: paragraphs, bullet lists, bold. No raw HTML is ever rendered. */
function Markdown({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part));
  return (
    <>
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*([-*]|\d+\.)\s/.test(l))) return <ul key={i} className="my-2 list-disc space-y-1 pl-5">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*([-*]|\d+\.)\s/, ""))}</li>)}</ul>;
        return <p key={i} className="my-2 whitespace-pre-line">{inline(b.replace(/^#+\s*/, ""))}</p>;
      })}
    </>
  );
}

export function Chat({ t, common, conversations, activeId, initial, disabled }: {
  t: Dictionary["assistant"]; common: Dictionary["common"]; conversations: Array<{ id: string; title: string }>; activeId: string | null; initial: Msg[]; disabled: boolean;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<Msg[]>(initial);
  const [conv, setConv] = useState<string | null>(activeId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setMessages(initial); setConv(activeId); }, [activeId, initial]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages.length, busy]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    setBusy(true); setError(null);
    const optimistic: Msg = { id: `tmp-${Date.now()}`, role: "user", content: text, created_at: new Date().toISOString() };
    setMessages((m) => [...m, optimistic]);
    try {
      let id = conv;
      if (!id) {
        const c = await api<{ id: string }>("/assistant/conversations", { method: "POST", body: {} });
        id = c.id; setConv(id);
        window.history.replaceState(null, "", `/assistant?c=${id}`);
      }
      const r = await api<{ question: Msg; answer: Msg }>(`/assistant/conversations/${id}/messages`, { method: "POST", body: { content: text } });
      setMessages((m) => [...m.filter((x) => x.id !== optimistic.id), r.question, r.answer]);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(false); }
  }

  const prompts = Object.values(t.prompts);
  return (
    <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
      <aside className="order-2 lg:order-1">
        <Link href="/assistant" className="mb-2 flex min-h-10 items-center justify-center rounded-lg border border-paper-line bg-white text-sm font-medium text-brand">＋ {t.newChat}</Link>
        <ul className="space-y-1">
          {conversations.map((c) => (
            <li key={c.id}><Link href={`/assistant?c=${c.id}`} className={cx("block truncate rounded-lg px-3 py-2 text-sm", c.id === conv ? "bg-brand-soft font-medium text-brand-dark" : "hover:bg-white")}>{c.title}</Link></li>
          ))}
        </ul>
      </aside>
      <section className="order-1 flex min-h-[60dvh] flex-col rounded-card border border-paper-line bg-white shadow-card lg:order-2" aria-label={t.title}>
        <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
          {messages.length === 0 && (
            <div className="py-6 text-center">
              <p className="mb-3 text-sm text-ink-muted">{t.subtitle}</p>
              <div className="flex flex-wrap justify-center gap-2">
                {prompts.map((p) => <button key={p} disabled={disabled || busy} onClick={() => send(p)} className="min-h-9 rounded-full border border-paper-line px-3 text-sm hover:border-brand disabled:opacity-50">{p}</button>)}
              </div>
            </div>
          )}
          {messages.map((m) => (
            <article key={m.id} className={cx("max-w-[92%] rounded-2xl px-4 py-3 text-sm", m.role === "user" ? "ml-auto bg-navy-900 text-white" : "bg-paper text-ink")}>
              {m.role === "assistant" ? <AssistantMessage m={m} t={t} convId={conv} /> : <p className="whitespace-pre-line">{m.content}</p>}
            </article>
          ))}
          {busy && <div className="w-24 animate-pulse rounded-2xl bg-paper px-4 py-3 text-sm text-ink-muted">…</div>}
          <div ref={endRef} />
        </div>
        {error && <p role="alert" className="px-4 pb-2 text-sm text-bad">{error}</p>}
        <form className="sticky bottom-16 flex gap-2 border-t border-paper-line bg-white p-3 lg:bottom-0" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; const v = String(new FormData(f).get("q") ?? ""); f.reset(); void send(v); }}>
          <label htmlFor="q" className="sr-only">{t.placeholder}</label>
          <textarea id="q" name="q" rows={1} maxLength={8000} placeholder={t.placeholder} disabled={disabled || busy} className={`${inputClass} resize-none py-2.5`}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
          <Button type="submit" disabled={disabled || busy}>{t.send}</Button>
        </form>
        {conv && <div className="px-3 pb-3 text-right"><button className="text-xs text-ink-faint underline" onClick={async () => { if (!confirm(common.confirmDelete)) return; await api(`/assistant/conversations/${conv}`, { method: "DELETE" }); window.location.href = "/assistant"; }}>{t.deleteChat}</button></div>}
      </section>
    </div>
  );
}

function AssistantMessage({ m, t, convId }: { m: Msg; t: Dictionary["assistant"]; convId: string | null }) {
  const s = m.structured ?? {};
  const [fb, setFb] = useState<boolean | null>(null);
  return (
    <div>
      {s.confidence_label && <div className="mb-1"><Badge tone={CONF_TONE[s.confidence_label] ?? "neutral"}>{t.confidence[s.confidence_label]}</Badge></div>}
      <Markdown text={m.content} />
      {!!s.recommendations?.length && (
        <div className="mt-2 rounded-lg border border-paper-line bg-white p-2"><p className="text-xs font-semibold uppercase text-ink-faint">{t.recommendation}</p><ul className="list-disc pl-5">{s.recommendations.map((r) => <li key={r}>{r}</li>)}</ul></div>
      )}
      {!!s.citations?.length && (
        <div className="mt-2"><p className="text-xs font-semibold uppercase text-ink-faint">{t.sources}</p>
          <ol className="list-decimal space-y-1 pl-5 text-xs">{s.citations.map((c, i) => <li key={i}><span>{c.claim}</span> — <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-brand">{c.url}</a></li>)}</ol></div>
      )}
      {!!s.known_unknowns?.length && <div className="mt-2 text-xs text-warn"><p className="font-semibold uppercase">{t.unknowns}</p><ul className="list-disc pl-5">{s.known_unknowns.map((u) => <li key={u}>{u}</li>)}</ul></div>}
      {!!s.suggested_next_steps?.length && <div className="mt-2 text-xs"><p className="font-semibold uppercase text-ink-faint">{t.nextSteps}</p><ul className="list-disc pl-5">{s.suggested_next_steps.map((u) => <li key={u}>{u}</li>)}</ul></div>}
      {!!s.profile_update_suggestions?.length && <div className="mt-2 text-xs"><Link href="/settings/profile" className="text-brand underline">＋ {s.profile_update_suggestions.join("; ")}</Link></div>}
      {convId && !m.id.startsWith("tmp") && (
        <div className="mt-2 flex gap-2 text-xs text-ink-faint">
          {fb === null ? (
            <>
              <button onClick={() => { setFb(true); void api(`/assistant/conversations/${convId}/feedback`, { method: "POST", body: { message_id: m.id, helpful: true } }); }} aria-label={t.helpful}>👍</button>
              <button onClick={() => { setFb(false); void api(`/assistant/conversations/${convId}/feedback`, { method: "POST", body: { message_id: m.id, helpful: false } }); }} aria-label={t.notHelpful}>👎</button>
            </>
          ) : <span>✓</span>}
        </div>
      )}
    </div>
  );
}
