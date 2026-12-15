"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Palette } from "lucide-react";
import "./themes.css";

export type AgamTheme = "base" | "a" | "b" | "c" | "d";

const THEMES: Array<{ key: AgamTheme; label: string; hint: string }> = [
  { key: "base", label: "לפני", hint: "העיצוב הנוכחי" },
  { key: "a", label: "א", hint: "רשמי ושקט" },
  { key: "b", label: "ב", hint: "מודרני ובטוח" },
  { key: "c", label: "ג", hint: "חמ״ל" },
  { key: "d", label: "ד", hint: "כמו המשימות" },
];

export const AGAM_THEME_KEY = "agam-theme";
const COLLAPSED_KEY = "agam-theme-switcher-collapsed";

function isTheme(value: string | null): value is AgamTheme {
  return value === "base" || value === "a" || value === "b" || value === "c" || value === "d";
}

/** Applies a theme instantly (no colour fade): block transitions, set, flush styles, unblock. */
function applyTheme(theme: AgamTheme) {
  const html = document.documentElement;
  html.dataset.agamThemeSwitching = "";
  if (theme === "base") delete html.dataset.agamTheme;
  else html.dataset.agamTheme = theme;
  void window.getComputedStyle(html).color;
  void html.offsetHeight;
  delete html.dataset.agamThemeSwitching;
}

/**
 * Design-direction preview for the officers module (see ./themes.css).
 *
 * `preview` is decided on the server (agam layout): true only on Vercel preview deployments and in
 * local development. When false nothing renders and no theme is applied, so production keeps the
 * current look. When true:
 * - a floating switcher (לפני | א | ב | ג | ד) lets reviewers change direction live;
 * - the choice persists in localStorage, `?agam-theme=a|b|c|d|base` overrides it;
 * - <AgamThemeScript> applies the stored choice before first paint, so there is no flash.
 * <html data-agam-theme> is removed when the officers screens unmount, so other modules never get it.
 */
export function AgamThemeRoot({ preview }: { preview: boolean }) {
  const [theme, setTheme] = useState<AgamTheme>("base");
  const [collapsed, setCollapsed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!preview) {
      delete document.documentElement.dataset.agamTheme;
      return;
    }
    const fromUrl = new URLSearchParams(window.location.search).get(AGAM_THEME_KEY);
    if (isTheme(fromUrl)) window.localStorage.setItem(AGAM_THEME_KEY, fromUrl);
    const stored = window.localStorage.getItem(AGAM_THEME_KEY);
    setTheme(isTheme(stored) ? stored : "base");
    setCollapsed(window.localStorage.getItem(COLLAPSED_KEY) === "1");
    setReady(true);
  }, [preview]);

  useEffect(() => {
    if (!preview || !ready) return;
    applyTheme(theme);
  }, [preview, ready, theme]);

  useEffect(() => {
    if (!preview) return;
    return () => {
      delete document.documentElement.dataset.agamTheme;
    };
  }, [preview]);

  if (!preview || !ready) return null;

  const choose = (next: AgamTheme) => {
    window.localStorage.setItem(AGAM_THEME_KEY, next);
    setTheme(next);
  };
  const setFolded = (next: boolean) => {
    window.localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
    setCollapsed(next);
  };
  const current = THEMES.find((item) => item.key === theme) ?? THEMES[0];
  const currentName = current.key === "base" ? "לפני" : `כיוון ${current.label}`;

  // Fixed neutral styling on purpose: the switcher must not take the theme's colours, radius or font.
  return (
    <div
      data-design-switcher=""
      dir="rtl"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] z-[45] flex justify-center px-3 md:bottom-5"
      style={{ fontFamily: "var(--font-heebo), Arial, sans-serif" }}
    >
      {collapsed ? (
        <button
          type="button"
          onClick={() => setFolded(false)}
          aria-label={`תצוגת עיצוב לבחינה: ${currentName}. הקשה לפתיחה`}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-[#16181d]/90 px-3 py-1.5 text-xs font-bold text-white shadow-[0_10px_28px_-10px_rgba(0,0,0,0.6)] outline-1 -outline-offset-4 outline-white/40 outline-dashed backdrop-blur"
        >
          <Palette size={14} aria-hidden />
          עיצוב: {current.label}
        </button>
      ) : (
        <div
          role="group"
          aria-label="תצוגת עיצוב לבחינה"
          className="pointer-events-auto flex max-w-full items-center gap-2 rounded-full bg-[#16181d]/90 py-1.5 pe-1.5 ps-3.5 text-white shadow-[0_14px_34px_-12px_rgba(0,0,0,0.65)] outline-1 -outline-offset-4 outline-white/40 outline-dashed backdrop-blur"
        >
          <span className="shrink-0 text-[11px] font-semibold leading-tight text-white/70">
            תצוגת עיצוב
            <br className="sm:hidden" />
            <span className="hidden sm:inline"> · </span>
            לבחינה
          </span>
          <div role="radiogroup" aria-label="כיוון עיצוב" className="flex items-center gap-0.5 rounded-full bg-white/10 p-0.5">
            {THEMES.map((item) => {
              const active = item.key === theme;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  title={item.hint}
                  onClick={() => choose(item.key)}
                  className={`min-h-8 min-w-8 rounded-full px-2 text-xs sm:min-w-9 sm:px-2.5 font-bold transition-colors ${
                    active ? "bg-white text-[#16181d]" : "text-white/80 hover:bg-white/15 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setFolded(true)}
            aria-label="הקטנת תצוגת העיצוב"
            title="הקטנה"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/15 hover:text-white"
          >
            <ChevronDown size={16} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
