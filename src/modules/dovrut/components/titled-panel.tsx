import type { ReactNode } from "react";
import { TONES } from "@/modules/dovrut/lib/ui";

/** A panel with its title as a quiet vertical band on the right edge. */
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
      className="dashboard-glass flex min-w-0 overflow-hidden rounded-2xl print:hidden"
    >
      <h2
        className={`flex w-9 shrink-0 items-center justify-center py-4 text-base font-bold tracking-wide sm:w-11 ${TONES[tone]}`}
      >
        <span className="rotate-180 whitespace-nowrap [writing-mode:vertical-rl]">{title}</span>
      </h2>
      <div className="min-w-0 flex-1 p-4 sm:p-5">{children}</div>
    </section>
  );
}
