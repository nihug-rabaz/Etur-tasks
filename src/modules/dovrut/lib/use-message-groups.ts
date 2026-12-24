"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
