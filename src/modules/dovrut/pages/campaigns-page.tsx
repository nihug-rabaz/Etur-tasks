"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { EntityActions } from "@/modules/dovrut/components/entity-actions";
import { EditCampaignDrawer } from "@/modules/dovrut/components/create-campaign-drawer";
import { dovrutFetch } from "@/modules/dovrut/lib/dovrut-fetch";
import { useDovrutPermissions } from "@/modules/dovrut/lib/use-dovrut-permissions";
import { useDovrutMutatedReload } from "@/modules/dovrut/lib/use-dovrut-reload";
import type { DovrutCampaign } from "@/modules/dovrut/types";

const STATUS_LABELS: Record<string, string> = {
  active: "פעיל",
  on_hold: "מושהה",
  completed: "הושלם",
  draft: "טיוטה",
};

export function DovrutCampaignsPage() {
  const [campaigns, setCampaigns] = useState<DovrutCampaign[]>([]);
  const { canEdit } = useDovrutPermissions();
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<DovrutCampaign | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await dovrutFetch<{ campaigns: DovrutCampaign[] }>("/api/dovrut/campaigns");
      setCampaigns(data.campaigns);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "טעינה נכשלה");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);
  useDovrutMutatedReload(load);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-3 py-4 sm:px-6 sm:py-6">
      <div>
        <h1 className="text-2xl font-extrabold text-text-primary">קמפיינים</h1>
        <p className="mt-1 text-sm text-text-muted">
          קמפיין ← פרויקט ← אייטם
        </p>
      </div>
      {error ? <p className="text-xs font-semibold text-rose-600">{error}</p> : null}
      <ul className="space-y-2">
        {campaigns.map((campaign) => (
          <li
            key={campaign.id}
            className="min-w-0 overflow-hidden rounded-xl bg-surface-1 shadow-[var(--shadow-soft)] px-4 py-3"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <p className="break-words text-base font-extrabold">{campaign.name}</p>
                <p className="mt-0.5 line-clamp-2 break-words text-[11px] text-text-muted">
                  {campaign.status !== "active"
                    ? `${STATUS_LABELS[campaign.status] ?? campaign.status}${
                        campaign.description ? " · " : ""
                      }`
                    : ""}
                  {campaign.description ?? ""}
                </p>
                <Link
                  href={`/dovrut/projects?campaignId=${campaign.id}`}
                  className="mt-2 inline-block text-xs font-bold text-accent-primary"
                >
                  לפרויקטים של הקמפיין →
                </Link>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => setEditing(campaign)}
                    className="rounded-xl bg-accent-primary/10 px-3 py-2 text-sm font-bold text-accent-primary"
                  >
                    עריכה
                  </button>
                ) : null}
                <EntityActions
                  kind="campaign"
                  id={campaign.id}
                  name={campaign.name}
                  status={campaign.status}
                />
              </div>
            </div>
          </li>
        ))}
        {campaigns.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-muted">אין קמפיינים</p>
        ) : null}
      </ul>

      <EditCampaignDrawer
        campaign={editing}
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        onSaved={() => void load()}
      />
    </div>
  );
}
