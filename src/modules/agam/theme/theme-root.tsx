"use client";

import { useEffect, useState } from "react";
import "./themes.css";

export type AgamTheme = "base" | "a" | "b" | "c";

const THEMES: Array<{ key: AgamTheme; label: string; hint: string }> = [
  { key: "base", label: "נוכחי", hint: "העיצוב הנוכחי" },
  { key: "a", label: "א", hint: "רשמי ושקט" },
  { key: "b", label: "ב", hint: "מודרני ובטוח" },
  { key: "c", label: "ג", hint: "חמ״ל" },
];

const THEME_KEY = "agam-theme";
const PICKER_KEY = "agam-theme-picker";

function isTheme(value: string | null): value is AgamTheme {
  return value === "base" || value === "a" || value === "b" || value === "c";
}

/**
 * Design-direction switch for the officers module (see ./themes.css).
 * - `?agam-theme=a|b|c|base` picks a direction and remembers it in this browser.
 * - `?agam-theme-picker=1` shows a small switcher (for demos); `?agam-theme-picker=0` hides it.
 * Sets <html data-agam-theme> only while an officers screen is mounted, so overlays get the theme
 * and other modules never do. Default: base look, no switcher.
 */
export function AgamThemeRoot() {
  const [theme, setTheme] = useState<AgamTheme>("base");
  const [picker, setPicker] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get(THEME_KEY);
    if (isTheme(fromUrl)) window.localStorage.setItem(THEME_KEY, fromUrl);
    const pickerParam = params.get(PICKER_KEY);
    if (pickerParam === "1" || pickerParam === "0") window.localStorage.setItem(PICKER_KEY, pickerParam);
    const stored = window.localStorage.getItem(THEME_KEY);
    setTheme(isTheme(stored) ? stored : "base");
    setPicker(window.localStorage.getItem(PICKER_KEY) === "1");
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    // Switch colours instantly: block transitions, apply, flush styles, unblock.
    html.dataset.agamThemeSwitching = "";
    if (theme === "base") delete html.dataset.agamTheme;
    else html.dataset.agamTheme = theme;
    void window.getComputedStyle(html).color;
    void html.offsetHeight;
    delete html.dataset.agamThemeSwitching;
    return () => {
      delete html.dataset.agamTheme;
    };
  }, [theme]);

  if (!picker) return null;

  return (
    <div
      role="radiogroup"
      aria-label="כיוון עיצוב"
      className="fixed bottom-24 end-3 z-40 flex items-center gap-0.5 rounded-full bg-surface-1 p-1 text-xs font-bold shadow-raised md:bottom-4"
    >
      {THEMES.map((item) => {
        const active = item.key === theme;
        return (
          <button
            key={item.key}
            type="button"
            role="radio"
            aria-checked={active}
            title={item.hint}
            onClick={() => {
              window.localStorage.setItem(THEME_KEY, item.key);
              setTheme(item.key);
            }}
            className={`ds-focus rounded-full px-3 py-1.5 transition ${
              active ? "bg-accent-primary text-white" : "text-text-secondary hover:bg-surface-2"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
