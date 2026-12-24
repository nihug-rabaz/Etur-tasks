"use client";

import { X } from "lucide-react";
import { useRef } from "react";

/** A list typed row by row: Enter fixes the row and opens the next one. Stored one per line. */
export function RolesField({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className: string;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const rows = value.split("\n");

  const focusRow = (index: number) =>
    requestAnimationFrame(() =>
      listRef.current?.querySelectorAll<HTMLInputElement>("input")[index]?.focus(),
    );
  const set = (next: string[]) => onChange(next.join("\n"));
  const remove = (index: number) => {
    set(rows.length > 1 ? rows.filter((_, i) => i !== index) : [""]);
    focusRow(Math.max(0, index - 1));
  };

  return (
    <fieldset className="min-w-0 sm:col-span-2">
      <legend className="mb-1 text-xs font-bold text-text-muted">{label}</legend>
      <div ref={listRef} className="space-y-2">
        {rows.map((row, index) => (
          <div key={index} className="flex items-center gap-2">
            <input
              value={row}
              onChange={(event) =>
                set(rows.map((item, i) => (i === index ? event.target.value : item)))
              }
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  if (!row.trim()) return;
                  set([...rows.slice(0, index + 1), "", ...rows.slice(index + 1)]);
                  focusRow(index + 1);
                } else if (event.key === "Backspace" && !row && rows.length > 1) {
                  event.preventDefault();
                  remove(index);
                }
              }}
              enterKeyHint="next"
              aria-label={`${label} ${index + 1}`}
              placeholder={index === 0 ? "תפקיד, ואז Enter לתפקיד הבא" : "עוד תפקיד"}
              className={className}
            />
            {rows.length > 1 || row ? (
              <button
                type="button"
                aria-label={`הסרת תפקיד ${index + 1}`}
                onClick={() => remove(index)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-text-secondary hover:bg-surface-2"
              >
                <X size={16} />
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </fieldset>
  );
}
