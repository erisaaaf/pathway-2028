"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Button, cx, type ButtonVariant } from "./ui";

export interface ApiErrorBody { code: string; message: string; field_errors?: Record<string, string[]> }

/** Typed fetch against /api/v1 with the standard envelope. */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  const res = await fetch(`/api/v1${path}`, {
    method: init.method ?? "GET",
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    credentials: "same-origin",
  });
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
    const err = (json.error ?? { code: "ERROR", message: "Request failed" }) as ApiErrorBody;
    throw Object.assign(new Error(err.message), { body: err });
  }
  return json.data as T;
}

/** Button that performs an API mutation then refreshes server data. */
export function ActionButton({
  path, method = "POST", body, children, variant = "secondary", size = "sm", confirm, onDone, redirectTo, className, disabled,
}: {
  path: string; method?: string; body?: unknown; children: ReactNode; variant?: ButtonVariant; size?: "sm" | "md";
  confirm?: string; onDone?: (data: unknown) => void; redirectTo?: string; className?: string; disabled?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col">
      <Button
        type="button" variant={variant} size={size} className={className} disabled={pending || disabled} aria-busy={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          start(async () => {
            try {
              const data = await api(path, { method, body });
              onDone?.(data);
              if (redirectTo) router.push(redirectTo);
              else router.refresh();
            } catch (e) {
              setError((e as Error).message);
            }
          });
        }}
      >
        {pending ? "…" : children}
      </Button>
      {error && <span role="alert" className="mt-1 text-xs text-bad">{error}</span>}
    </span>
  );
}

export function SaveToggle({ itemType, itemId, saved, labels }: { itemType: string; itemId: string; saved: boolean; labels: { save: string; saved: string } }) {
  return saved ? (
    <ActionButton path={`/saved-items?item_type=${itemType}&item_id=${itemId}`} method="DELETE" variant="secondary">{labels.saved}</ActionButton>
  ) : (
    <ActionButton path="/saved-items" body={{ item_type: itemType, item_id: itemId }} variant="primary">☆ {labels.save}</ActionButton>
  );
}

export function TrackButton({ itemType, itemId, name, deadline, label }: { itemType: string; itemId: string; name: string; deadline: string | null; label: string }) {
  const router = useRouter();
  return (
    <ActionButton
      path="/applications"
      body={{ item_type: itemType, item_id: itemId, application_name: name.slice(0, 200), deadline_at: deadline }}
      onDone={(d) => router.push(`/applications/${(d as { id: string }).id}`)}
    >
      ＋ {label}
    </ActionButton>
  );
}

/** Generic JSON form: collects named inputs, coerces numbers/booleans/arrays, submits to the API. */
export function JsonForm({
  path, method = "POST", children, submitLabel, onDone, resetOnSuccess, className, transform,
}: {
  path: string; method?: string; children: ReactNode; submitLabel: string; onDone?: (d: unknown) => void;
  resetOnSuccess?: boolean; className?: string; transform?: (v: Record<string, unknown>) => Record<string, unknown>;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className={cx("space-y-4", className)}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const values: Record<string, unknown> = {};
        for (const el of Array.from(form.elements) as HTMLInputElement[]) {
          if (!el.name || el.disabled) continue;
          const kind = el.dataset.kind;
          if (el.type === "checkbox" && kind !== "multi") values[el.name] = el.checked;
          else if (kind === "multi") {
            const arr = (values[el.name] as string[]) ?? [];
            if (el.checked) arr.push(el.value);
            values[el.name] = arr;
          } else if (kind === "list") values[el.name] = el.value.split(",").map((s) => s.trim()).filter(Boolean);
          else if (kind === "upperlist") values[el.name] = el.value.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
          else if (kind === "number") values[el.name] = el.value === "" ? null : Number(el.value);
          else if (kind === "nullable") values[el.name] = el.value === "" ? null : el.value;
          else if (kind === "json") { try { values[el.name] = el.value ? JSON.parse(el.value) : null; } catch { values[el.name] = el.value; } }
          else values[el.name] = el.value;
        }
        setErrors({});
        setMsg(null);
        start(async () => {
          try {
            // "a.b" names nest into objects; an object whose fields are all empty becomes null.
            for (const key of Object.keys(values)) {
              if (!key.includes(".")) continue;
              const [parent, child] = key.split(".", 2) as [string, string];
              const obj = (values[parent] as Record<string, unknown>) ?? {};
              obj[child] = values[key];
              values[parent] = obj;
              delete values[key];
            }
            for (const [k, v] of Object.entries(values)) {
              if (v && typeof v === "object" && !Array.isArray(v) && Object.values(v).every((x) => x === null || x === "")) values[k] = null;
            }
            const d = await api(path, { method, body: transform ? transform(values) : values });
            setMsg({ ok: true, text: "✓" });
            if (resetOnSuccess) form.reset();
            onDone?.(d);
            router.refresh();
          } catch (err) {
            const body = (err as { body?: ApiErrorBody }).body;
            setErrors(body?.field_errors ?? {});
            setMsg({ ok: false, text: body?.message ?? (err as Error).message });
          }
        });
      }}
    >
      {children}
      {Object.keys(errors).length > 0 && (
        <ul role="alert" className="rounded-lg border border-bad-soft bg-bad-soft px-3 py-2 text-sm text-bad">
          {Object.entries(errors).map(([k, v]) => <li key={k}><strong>{k}</strong>: {v.join(", ")}</li>)}
        </ul>
      )}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending} aria-busy={pending}>{pending ? "…" : submitLabel}</Button>
        {msg && <span role="status" className={cx("text-sm", msg.ok ? "text-ok" : "text-bad")}>{msg.text}</span>}
      </div>
    </form>
  );
}

export function LanguageSwitcher({ locale, label }: { locale: "en" | "sq"; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className="inline-flex items-center gap-1 text-sm">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        className="min-h-9 rounded-lg border border-paper-line bg-white px-2 text-sm"
        value={locale}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value;
          document.cookie = `p28_locale=${next}; path=/; max-age=31536000; samesite=lax`;
          start(async () => {
            await api("/me/preferences", { method: "PATCH", body: { interface_language: next } }).catch(() => undefined);
            router.refresh();
          });
        }}
      >
        <option value="en">English</option>
        <option value="sq">Shqip</option>
      </select>
    </label>
  );
}
