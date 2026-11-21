"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/client";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { Button, Field, inputClass } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/dictionaries";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.docx,.txt";
const MAX = 10 * 1024 * 1024;

/**
 * 1) server validates metadata and returns a signed upload token for a server-generated key,
 * 2) browser uploads directly to the private bucket, 3) server verifies content and marks ready.
 */
export function UploadForm({ t }: { t: Dictionary }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "uploading" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="grid gap-3 sm:grid-cols-[1fr_200px_auto] sm:items-end"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        const file = fd.get("file") as File | null;
        setError(null);
        if (!file || !file.size) return setError(t.documents.limits);
        if (file.size > MAX) return setError(t.documents.limits);
        setState("uploading");
        try {
          const mime = file.type || (file.name.endsWith(".txt") ? "text/plain" : "");
          const signed = await api<{ document_id: string; path: string; token: string }>("/documents/upload-url", {
            method: "POST", body: { filename: file.name, mime_type: mime, file_size: file.size, document_type: fd.get("document_type") },
          });
          const { error: upErr } = await createBrowserSupabase().storage.from("documents").uploadToSignedUrl(signed.path, signed.token, file, { contentType: mime });
          if (upErr) throw upErr;
          await api("/documents/confirm", { method: "POST", body: { document_id: signed.document_id } });
          form.reset();
          setState("done");
          router.refresh();
        } catch (err) {
          // Form state (selected type) is kept so the user can retry (Doc 03 §8).
          setError(`${t.documents.uploadFailed} ${(err as Error).message ?? ""}`);
          setState("idle");
        }
      }}
    >
      <Field label={t.documents.chooseFile} htmlFor="file" hint={t.documents.limits}>
        <input id="file" name="file" type="file" accept={ACCEPT} required className={`${inputClass} py-2`} />
      </Field>
      <Field label={t.documents.type} htmlFor="dtype">
        <select id="dtype" name="document_type" className={inputClass}>
          {Object.entries(t.documents.types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Button type="submit" disabled={state === "uploading"}>{state === "uploading" ? "…" : t.documents.upload}</Button>
      {error && <p role="alert" className="text-sm text-bad sm:col-span-3">{error}</p>}
      {state === "done" && <p role="status" className="text-sm text-ok sm:col-span-3">✓</p>}
    </form>
  );
}

export function DownloadButton({ id, label }: { id: string; label: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button size="sm" variant="secondary" disabled={busy} onClick={async () => {
      setBusy(true);
      try {
        const { url } = await api<{ url: string }>(`/documents/${id}/download-url`);
        window.location.assign(url); // short-lived (60 s) signed URL, never stored
      } finally { setBusy(false); }
    }}>{label}</Button>
  );
}
