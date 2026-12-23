import type { ReactNode } from "react";

const TONES = {
  violet: "bg-violet-600",
  amber: "bg-amber-600",
  sky: "bg-sky-700",
  emerald: "bg-emerald-700",
} as const;

/** A panel with its title as a vertical band on the right edge. */
export function TitledPanel({
  title,
  tone,
  children,
}: {
  title: string;
  tone: keyof typeof TONES;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="dashboard-glass flex min-w-0 overflow-hidden rounded-3xl print:hidden"
    >
      <h2
        className={`flex w-11 shrink-0 items-center justify-center py-4 text-lg font-black tracking-wide text-white sm:w-14 sm:text-xl ${TONES[tone]}`}
      >
        <span className="rotate-180 whitespace-nowrap [writing-mode:vertical-rl]">{title}</span>
      </h2>
      <div className="min-w-0 flex-1 p-4 sm:p-5">{children}</div>
    </section>
  );
}
