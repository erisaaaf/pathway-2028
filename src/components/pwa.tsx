"use client";
import { useEffect, useState } from "react";

/**
 * Registers the service worker and shows a refresh prompt when a new version is waiting.
 * The page keeps working normally in any browser without service-worker support.
 */
export function PwaManager({ labels }: { labels: { update: string; refresh: string; offline: string } }) {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const onOnline = () => setOffline(!navigator.onLine);
    onOnline();
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOnline);
    if (!("serviceWorker" in navigator)) return;
    let reloading = false;
    // Only reload when an EXISTING worker is replaced after the user accepted an update.
    // On first install clients.claim() also fires controllerchange; reloading then would
    // interrupt whatever the user is doing.
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloading || !hadController) return;
      reloading = true;
      window.location.reload();
    });
    navigator.serviceWorker.register("/sw.js").then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const sw = reg.installing;
        sw?.addEventListener("statechange", () => {
          if (sw.state === "installed" && navigator.serviceWorker.controller) setWaiting(sw);
        });
      });
      const t = setInterval(() => reg.update().catch(() => undefined), 60 * 60 * 1000);
      return () => clearInterval(t);
    }).catch(() => undefined);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOnline);
    };
  }, []);

  return (
    <>
      {offline && (
        <div role="status" className="fixed inset-x-0 top-0 z-50 bg-warn-soft px-4 py-2 text-center text-sm text-warn">{labels.offline}</div>
      )}
      {waiting && (
        <div role="alert" className="fixed inset-x-3 bottom-20 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-navy-900 px-4 py-3 text-sm text-white shadow-xl lg:bottom-6">
          <span>{labels.update}</span>
          <button className="min-h-9 rounded-lg bg-white px-3 font-medium text-navy-900" onClick={() => waiting.postMessage("SKIP_WAITING")}>{labels.refresh}</button>
        </div>
      )}
    </>
  );
}
