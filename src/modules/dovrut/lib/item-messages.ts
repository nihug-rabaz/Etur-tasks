import { DOMAIN_LABELS } from "@/modules/dovrut/lib/approval-flows";
import type { DovrutAudienceMessage } from "@/modules/dovrut/types";

export type BriefingSection = {
  kind: "audience" | "domain";
  title: string;
  messages: Array<Pick<DovrutAudienceMessage, "id" | "title" | "body">>;
};

export function domainLabel(key: string): string {
  return DOMAIN_LABELS[key] ?? key;
}

/** The messages an item gets from its audiences and domains: audiences first, then domains. */
export function messagesForItem(
  all: DovrutAudienceMessage[],
  audiences: string[],
  domains: string[],
): BriefingSection[] {
  return [
    ...audiences.map((audience) => ({
      kind: "audience" as const,
      title: audience,
      messages: all.filter(
        (row) =>
          row.audience === audience &&
          (!row.domain || domains.length === 0 || domains.includes(row.domain)),
      ),
    })),
    ...domains.map((domain) => ({
      kind: "domain" as const,
      title: domainLabel(domain),
      messages: all.filter((row) => row.audience === null && row.domain === domain),
    })),
  ].filter((section) => section.messages.length > 0);
}
