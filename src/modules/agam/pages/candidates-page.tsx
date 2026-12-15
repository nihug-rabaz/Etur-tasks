"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AgamCandidatesTable } from "@/modules/agam/components/candidates-table";
import { CreateCandidateDrawer } from "@/modules/agam/components/create-drawers";
import { agamFetch } from "@/modules/agam/lib/agam-fetch";
import type { AgamCandidate } from "@/modules/agam/types";
import { canAdmin, canEvaluate, canRamad } from "@/modules/agam/lib/permissions";
import { LoadingState, PageHeader, PageShell } from "@/components/ds";
import type { ModuleRole } from "@/shared/modules/types";

export function AgamCandidatesPage({ archived }: { archived: boolean }) {
  const [candidates, setCandidates] = useState<AgamCandidate[]>([]);
  const [role, setRole] = useState<ModuleRole | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await agamFetch<{ candidates: AgamCandidate[]; role: ModuleRole }>(
        `/api/agam/candidates${archived ? "?archived=1" : ""}`,
      );
      setCandidates(data.candidates);
      setRole(data.role);
    } catch {
      toast.error("טעינת המועמדים נכשלה");
    } finally {
      setLoaded(true);
    }
  }, [archived]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!loaded) {
    return <LoadingState />;
  }

  return (
    <PageShell>
      <PageHeader
        kicker="קצינים"
        title={archived ? "ארכיון מועמדים" : "מועמדים"}
        subtitle={
          archived ? "מועמדים שהועברו לארכיון" : `${candidates.length} מועמדים · חיפוש, סינון ומעבר מהיר לתיק`
        }
        actions={!archived && canEvaluate(role) ? <CreateCandidateDrawer onCreated={() => void load()} /> : null}
      />

      <AgamCandidatesTable
        candidates={candidates}
        isRamad={canRamad(role)}
        isAdmin={canAdmin(role)}
        showArchived={archived}
        onChanged={() => void load()}
      />
    </PageShell>
  );
}
