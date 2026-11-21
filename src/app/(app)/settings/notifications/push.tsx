"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/components/client";
import { Button, Notice } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/dictionaries";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

/** Permission is requested only after the user clicks, with the benefit explained (Doc 10 §2). */
export function PushToggle({ vapidKey, enabled, t }: { vapidKey: string | null; enabled: boolean; t: Dictionary["settings"] }) {
  const router = useRouter();
  const [support, setSupport] = useState<"checking" | "ok" | "unsupported" | "denied">("checking");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!vapidKey || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) setSupport("unsupported");
    else setSupport(Notification.permission === "denied" ? "denied" : "ok");
  }, [vapidKey]);

  if (support === "unsupported") return <Notice tone="neutral">{t.pushUnavailable}</Notice>;
  if (support === "denied") return <Notice tone="warn">{t.pushDenied}</Notice>;
  return (
    <div className="space-y-2">
      {enabled ? (
        <Button variant="secondary" disabled={busy} onClick={async () => {
          setBusy(true);
          try {
            const reg = await navigator.serviceWorker.ready;
            await (await reg.pushManager.getSubscription())?.unsubscribe();
            await api("/push/subscribe", { method: "DELETE" });
            router.refresh();
          } finally { setBusy(false); }
        }}>✓ {t.push} — off</Button>
      ) : (
        <Button disabled={busy || support === "checking"} onClick={async () => {
          setBusy(true); setErr(null);
          try {
            const perm = await Notification.requestPermission();
            if (perm !== "granted") { setSupport(perm === "denied" ? "denied" : "ok"); return; }
            const reg = await navigator.serviceWorker.register("/sw.js");
            await navigator.serviceWorker.ready;
            const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidKey!) });
            await api("/push/subscribe", { method: "POST", body: sub.toJSON() });
            router.refresh();
          } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
        }}>{t.enablePush}</Button>
      )}
      {err && <p role="alert" className="text-xs text-bad">{err}</p>}
    </div>
  );
}
