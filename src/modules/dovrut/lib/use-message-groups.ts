"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DOMAIN_LABELS } from "@/modules/dovrut/lib/approval-flows";
import { dovrutFetch } from "@/modules/dovrut/lib/dovrut-fetch";
import type { DovrutAudienceMessage, DovrutMessageGroup } from "@/modules/dovrut/types";

/** Audiences, domains and their messages, as managed on the messages screen. */
export function useMessageGroups() {
  const [groups, setGroups] = useState<DovrutMessageGroup[]>([]);
  const [messages, setMessages] = useState<DovrutAudienceMessage[]>([]);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      const data = await dovrutFetch<{
        groups: DovrutMessageGroup[];
        messages: DovrutAudienceMessage[];
      }>("/api/dovrut/audiences");
      setGroups(data.groups);
      setMessages(data.messages);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "טעינת המסרים נכשלה");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const audiences = useMemo(
    () => groups.filter((group) => group.kind === "audience").map((group) => group.key),
    [groups],
  );
  const domains = useMemo(
    () =>
      groups
        .filter((group) => group.kind === "domain")
        .map((group) => ({ value: group.key, label: group.label })),
    [groups],
  );

  return { groups, messages, audiences, domains, error, reload };
}

export function domainLabel(key: string): string {
  return DOMAIN_LABELS[key] ?? key;
}

/** The messages an item gets from its audiences and domains: audiences first, then domains. */
export function messagesForItem(
  all: DovrutAudienceMessage[],
  audiences: string[],
  domains: string[],
): Array<{ kind: "audience" | "domain"; title: string; messages: DovrutAudienceMessage[] }> {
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
