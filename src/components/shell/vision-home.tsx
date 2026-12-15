import Link from "next/link";
import { ArrowLeft, ShieldCheck, UserRound } from "lucide-react";
import { AreaTile } from "@/components/shell/area-identity";
import { moduleEntryHref } from "@/components/shell/frame-model";
import { listAccessibleModules, type ModuleRole } from "@/shared/modules/registry";

const PHOTO: Record<string, string> = {
  tasks: "/intro/portal/todo-list-hd.png",
  dovrut: "/intro/portal/newspapers-hd.png",
  agam: "/intro/portal/bahad1-hd.png",
  malshabim: "/intro/portal/soldiers-bags-hd.png",
  nagadim: "/intro/portal/beret-hd.png",
};

/** Platform home (vision): who you are, the modules you work in, and the two settings levels above them. */
export function VisionHome({
  name,
  isPlatformAdmin,
  roles,
}: {
  name: string | null;
  isPlatformAdmin: boolean;
  roles: Record<string, ModuleRole>;
}) {
  const access = { isPlatformAdmin, moduleRoles: roles };
  const modules = listAccessibleModules(access);
  const first = (name ?? "").trim().split(/\s+/)[0];
  return (
    <div className="vs-container flex flex-col gap-8 py-6 sm:gap-10 sm:py-10">
      <header className="flex flex-col gap-1.5 px-1">
        <p className="text-sm font-semibold text-text-muted">מדור אומ״ץ · הרבנות הצבאית</p>
        <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-tight text-text-primary sm:text-4xl">
          שלום{first ? `, ${first}` : ""}
        </h1>
        <p className="text-sm text-text-secondary sm:text-base">בחר מערכת. בכל מערכת: אותן לשוניות, אותו ״+ חדש״, ו״ניהול״ בסוף.</p>
      </header>

      <section aria-label="המערכות שלך" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {modules.map((moduleDef) => (
          <Link
            key={moduleDef.id}
            href={moduleEntryHref(moduleDef, access)}
            prefetch={false}
            data-area={moduleDef.id}
            className="vs-card vs-card-link vs-module-card ds-focus group flex flex-col overflow-hidden"
          >
            <div className="relative h-32 overflow-hidden bg-surface-2 sm:h-36">
              {PHOTO[moduleDef.id] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={PHOTO[moduleDef.id]} alt="" className="vs-module-photo h-full w-full object-cover" />
              ) : null}
              <span className="vs-module-rule absolute inset-x-0 bottom-0 h-1" aria-hidden />
            </div>
            <div className="flex items-center gap-3 p-4 sm:p-5">
              <AreaTile area={moduleDef.id} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="text-lg font-extrabold text-text-primary">{moduleDef.label}</p>
                <p className="truncate text-sm text-text-muted">{moduleDef.description}</p>
              </div>
              <ArrowLeft size={18} className="shrink-0 text-text-muted transition-transform group-hover:-translate-x-1" aria-hidden />
            </div>
          </Link>
        ))}
      </section>

      <section aria-label="הגדרות" className="grid gap-3 sm:grid-cols-2">
        <Link href="/settings/profile" className="vs-card vs-card-link ds-focus flex items-center gap-3 p-4" data-area="personal">
          <span className="vs-tile inline-flex h-10 w-10 items-center justify-center rounded-[0.8rem]">
            <UserRound size={19} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-extrabold text-text-primary">הגדרות אישיות</span>
            <span className="block truncate text-xs text-text-muted">פרופיל, גודל גופן והתראות — גם מתפריט המשתמש</span>
          </span>
        </Link>
        {isPlatformAdmin ? (
          <Link href="/platform" className="vs-card vs-card-link ds-focus flex items-center gap-3 p-4" data-area="platform">
            <span className="vs-tile inline-flex h-10 w-10 items-center justify-center rounded-[0.8rem]">
              <ShieldCheck size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold text-text-primary">ניהול פלטפורמה</span>
              <span className="block truncate text-xs text-text-muted">משתמשים, הרשאות והגדרות מערכת</span>
            </span>
          </Link>
        ) : null}
      </section>
    </div>
  );
}
