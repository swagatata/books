"use client";

import { useEffect } from "react";

/** Registers the app-shell service worker once the page has loaded. */
export function RegisterServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Offline shell is a nice-to-have; a failed registration shouldn't
        // interrupt the app.
      });
    }
  }, []);
  return null;
}
