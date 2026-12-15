"use client";

import { useEffect } from "react";

/**
 * Pages whose create form is inline (nagadim) open it from the frame's "+ חדש" menu via `#new`:
 * once the page has loaded, scroll the form into view and focus its first field.
 */
export function useNewAnchor(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const go = () => {
      if (window.location.hash !== "#new") return;
      const form = document.getElementById("new");
      if (!form) return;
      form.scrollIntoView({ behavior: "smooth", block: "start" });
      form.querySelector<HTMLElement>("input, select, textarea")?.focus({ preventScroll: true });
    };
    const id = window.setTimeout(go, 60);
    window.addEventListener("hashchange", go);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("hashchange", go);
    };
  }, [ready]);
}
