"use client";

import { useEffect, useState } from "react";
import { agamFetch } from "@/modules/agam/lib/agam-fetch";
import {
  DEFAULT_BAHAD1_CHECKLIST_CONFIG,
  type Bahad1ChecklistConfigItem,
} from "@/modules/agam/lib/bahad1-checklist";

/** The Bahad 1 checklist as configured in the admin tab "צ׳ק ליסט" (all items, for staff screens). */
export function useBahad1ChecklistItems(): Bahad1ChecklistConfigItem[] {
  const [items, setItems] = useState<Bahad1ChecklistConfigItem[]>(DEFAULT_BAHAD1_CHECKLIST_CONFIG);
  useEffect(() => {
    let alive = true;
    agamFetch<{ items: Bahad1ChecklistConfigItem[] }>("/api/agam/checklist")
      .then((data) => {
        if (alive && Array.isArray(data.items)) setItems(data.items);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return items;
}
