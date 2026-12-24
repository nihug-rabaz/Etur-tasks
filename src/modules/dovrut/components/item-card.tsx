import Link from "next/link";
import { WorkStatusTimeline } from "@/modules/dovrut/components/work-status-timeline";
import {
  itemAudiences,
  itemDomains,
  itemStatusClass,
  itemStatusLabel,
  itemWorkStatus,
  socialKindLabel,
} from "@/modules/dovrut/lib/item-display";
import { domainLabel } from "@/modules/dovrut/lib/item-messages";
import type { DovrutConcept } from "@/modules/dovrut/types";

export function ItemTags({ item }: { item: DovrutConcept }) {
  const audiences = itemAudiences(item);
  const domains = itemDomains(item);
  if (audiences.length === 0 && domains.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold">
      {domains.map((domain) => (
        <span
          key={`d-${domain}`}
          className="rounded-full bg-amber-500/12 px-2.5 py-1 text-amber-900 dark:text-amber-100"
        >
          תחום: {domainLabel(domain)}
        </span>
      ))}
      {audiences.map((audience) => (
        <span
          key={`a-${audience}`}
          className="rounded-full bg-violet-500/12 px-2.5 py-1 text-violet-800 dark:text-violet-200"
        >
          קהל: {audience}
        </span>
      ))}
    </div>
  );
}

export function SocialKindBadge({ item }: { item: DovrutConcept }) {
  const kind = socialKindLabel(item);
  if (!kind) return null;
  return (
    <span className="ms-2 inline-block rounded-lg bg-pink-500/12 px-2 py-0.5 align-middle text-xs font-extrabold text-pink-800 dark:text-pink-200">
      {kind}
    </span>
  );
}

export function ItemCard({
  item,
  compact = false,
  showProject = !compact,
}: {
  item: DovrutConcept;
  compact?: boolean;
  showProject?: boolean;
}) {
  const meta = [
    item.intake_source ? `הגיע מ${item.intake_source}` : null,
    showProject ? item.project_name : null,
    item.media_outlet ? `מערכת: ${item.media_outlet}` : null,
    item.interviewer ? `מראיין: ${item.interviewer}` : null,
  ].filter(Boolean);
  return (
    <Link
      href={`/dovrut/items/${item.id}`}
      className="block rounded-2xl bg-surface-1 p-4 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="break-words text-base font-extrabold leading-snug text-text-primary">
            {item.name}
            <SocialKindBadge item={item} />
          </p>
          {meta.length > 0 ? (
            <p className="mt-0.5 break-words text-xs text-text-muted">{meta.join(" · ")}</p>
          ) : null}
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold ${itemStatusClass(item)}`}
        >
          {itemStatusLabel(item)}
        </span>
      </div>
      <ItemTags item={item} />
      {compact ? null : (
        <div className="mt-3 border-t border-black/5 pt-3 dark:border-white/10">
          <WorkStatusTimeline
            currentStatus={itemWorkStatus(item)}
            type={item.type}
            size="compact"
            readOnly
          />
        </div>
      )}
    </Link>
  );
}
