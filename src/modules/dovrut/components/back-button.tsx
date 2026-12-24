"use client";

import { ArrowRight } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

type NavigationEntries = {
  currentEntry: { index: number } | null;
  entries: () => Array<{ url: string | null }>;
};

/** The previous screen of this site, or null when there is none or it is the sign-in page. */
function hasPreviousScreen(movedInside: boolean): boolean {
  const isScreen = (url: string) => {
    const { origin, pathname } = new URL(url);
    return origin === window.location.origin && !/^\/(login|api)(\/|$)/.test(pathname);
  };
  const { navigation } = window as unknown as { navigation?: NavigationEntries };
  if (navigation?.currentEntry) {
    const previous = navigation.entries()[navigation.currentEntry.index - 1]?.url;
    return Boolean(previous && isScreen(previous));
  }
  return movedInside || Boolean(document.referrer && isScreen(document.referrer));
}

/** Top right of every dovrut screen. Opened straight from a notification, it leads home. */
export function BackButton({ home }: { home: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const firstPath = useRef(pathname);
  const movedInside = useRef(false);

  useEffect(() => {
    if (pathname !== firstPath.current) movedInside.current = true;
  }, [pathname]);

  if (pathname === home) return null;
  return (
    <div className="px-3 pt-3 sm:px-6 sm:pt-4 print:hidden">
      <button
        type="button"
        onClick={() => (hasPreviousScreen(movedInside.current) ? router.back() : router.push(home))}
        className="inline-flex items-center gap-2 rounded-2xl bg-accent-primary px-5 py-2.5 text-base font-extrabold text-white shadow-[var(--shadow-soft)] transition hover:brightness-110 active:scale-95"
      >
        <ArrowRight size={20} aria-hidden />
        חזור
      </button>
    </div>
  );
}
