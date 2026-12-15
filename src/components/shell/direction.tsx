"use client";

import { useEffect, useState } from "react";
import { Palette } from "lucide-react";
import "@/modules/agam/theme/themes.css";

/**
 * Design direction for the whole platform (vision). Reuses the officers theme mechanism
 * (<html data-agam-theme>, src/modules/agam/theme/themes.css) but app-wide:
 *   ד "כמו המשימות" — the default, the most familiar look, pushed further by src/styles/vision-shell.css;
 *   ג "חמ״ל"        — the alternative, one click away to show the commander a second option.
 * `?direction=c|d` overrides; the choice persists in localStorage.
 */
export type Direction = "d" | "c";
const KEY = "vision-direction";

function apply(direction: Direction) {
  const html = document.documentElement;
  html.dataset.agamThemeSwitching = "";
  html.dataset.agamTheme = direction;
  void window.getComputedStyle(html).color;
  delete html.dataset.agamThemeSwitching;
}

export function DirectionSwitch() {
  const [direction, setDirection] = useState<Direction>("d");
  useEffect(() => {
    const stored = window.localStorage.getItem(KEY);
    const next: Direction = stored === "c" ? "c" : "d";
    setDirection(next);
    apply(next);
  }, []);
  const choose = (next: Direction) => {
    window.localStorage.setItem(KEY, next);
    setDirection(next);
    apply(next);
  };
  return (
    <div role="radiogroup" aria-label="כיוון עיצוב" title="כיוון עיצוב לבחינה" className="vs-direction hidden items-center gap-0.5 rounded-full p-0.5 lg:inline-flex">
      <Palette size={14} className="mx-1.5 text-text-muted" aria-hidden />
      {(
        [
          ["d", "ד · מוכר"],
          ["c", "ג · חמ״ל"],
        ] as const
      ).map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={direction === key}
          onClick={() => choose(key)}
          className="vs-direction-option ds-focus"
          data-active={direction === key || undefined}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
