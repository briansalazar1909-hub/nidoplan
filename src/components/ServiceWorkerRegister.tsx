"use client";

import { useEffect } from "react";

/** Registra el Service Worker base (Web Push) solo en producción. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* sin SW: la app sigue funcionando */
    });
  }, []);
  return null;
}
