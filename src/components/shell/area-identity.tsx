import {
  ClipboardList,
  LayoutGrid,
  ListChecks,
  Medal,
  Megaphone,
  ShieldCheck,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

/**
 * Module identity: one icon and one hue per area, shown in the header tile, the switcher and the home cards.
 * The hue only marks identity (tile, a thin rule); actions and the active tab always use the one accent colour.
 */
export const AREA_ICON: Record<string, LucideIcon> = {
  home: LayoutGrid,
  tasks: ListChecks,
  dovrut: Megaphone,
  agam: Medal,
  malshabim: ClipboardList,
  nagadim: UsersRound,
  platform: ShieldCheck,
  personal: UserRound,
};

export function AreaTile({
  area,
  size = "md",
  className = "",
}: {
  area: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const Icon = AREA_ICON[area] ?? LayoutGrid;
  const box = size === "lg" ? "h-12 w-12 rounded-[0.95rem]" : size === "sm" ? "h-7 w-7 rounded-[0.55rem]" : "h-10 w-10 rounded-[0.8rem]";
  const icon = size === "lg" ? 22 : size === "sm" ? 15 : 19;
  return (
    <span data-area={area} aria-hidden className={`vs-tile inline-flex shrink-0 items-center justify-center ${box} ${className}`}>
      <Icon size={icon} strokeWidth={2.1} />
    </span>
  );
}
