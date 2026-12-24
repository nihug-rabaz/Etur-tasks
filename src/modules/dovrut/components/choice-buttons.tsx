"use client";

/** A required choice between a few options, shown side by side. */
export function ChoiceButtons<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="min-w-0 sm:col-span-2">
      <legend className="mb-2 text-xs font-bold text-text-secondary">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={`rounded-2xl border-2 px-3 py-3 text-base font-extrabold transition ${
              value === option.value
                ? "border-accent-primary bg-accent-primary/12 text-accent-primary"
                : "border-transparent bg-surface-2 text-text-primary hover:bg-accent-primary/8"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export const ITEM_TYPE_OPTIONS = [
  { value: "article_interview" as const, label: "כתבה / ראיון" },
  { value: "social_media" as const, label: "סושיאל" },
];

export const SOCIAL_KIND_OPTIONS = [
  { value: "text" as const, label: "פוסט" },
  { value: "video" as const, label: "סרטון" },
];
