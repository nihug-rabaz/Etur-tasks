import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, type LucideIcon } from "lucide-react";

/**
 * Hub pages (module "ניהול" tab, platform overview): one card per thing you can manage,
 * the same look in every module.
 */
export type HubItem = {
  title: string;
  description: string;
  icon: LucideIcon;
  href?: string;
  note?: string;
  disabled?: boolean;
};

export function HubSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="px-1">
        <h2 className="text-base font-extrabold text-text-primary">{title}</h2>
        {hint ? <p className="mt-0.5 text-sm text-text-muted">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function HubGrid({ items }: { items: HubItem[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => {
        const Icon = item.icon;
        const body = (
          <>
            <span className="vs-create-icon inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control">
              <Icon size={20} strokeWidth={2.1} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.95rem] font-extrabold text-text-primary">{item.title}</span>
              <span className="mt-0.5 block text-sm leading-snug text-text-muted">{item.description}</span>
              {item.note ? <span className="mt-1.5 block text-xs font-semibold text-text-secondary">{item.note}</span> : null}
            </span>
            {item.href && !item.disabled ? <ChevronLeft size={18} className="mt-1 shrink-0 text-text-muted" aria-hidden /> : null}
          </>
        );
        const cls = "vs-card flex items-start gap-3.5 p-4 sm:p-5";
        return item.href && !item.disabled ? (
          <Link key={item.title} href={item.href} className={`${cls} vs-card-link ds-focus`}>
            {body}
          </Link>
        ) : (
          <div key={item.title} className={`${cls} ${item.disabled ? "opacity-60" : ""}`}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

export function HubPage({ children }: { children: ReactNode }) {
  return <div className="vs-container flex flex-col gap-6 py-5 sm:gap-8 sm:py-7">{children}</div>;
}
