"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/modal";
import { buttonClass } from "@/components/ds";
import { agamFetch } from "@/modules/agam/lib/agam-fetch";

/** Permanent delete of a candidate, behind a confirmation. Managers only (the API enforces it). */
export function DeleteCandidateButton({
  candidate,
  className,
  onDeleted,
}: {
  candidate: { id: string; full_name: string; personal_number: string; archived: boolean };
  className: string;
  onDeleted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await agamFetch(`/api/agam/candidates/${candidate.id}`, { method: "DELETE" });
      toast.success("המועמד נמחק");
      setOpen(false);
      onDeleted();
    } catch {
      toast.error("המחיקה נכשלה");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={className}
        title="מחיקת מועמד"
        aria-label="מחיקת מועמד"
        onClick={() => setOpen(true)}
      >
        <Trash2 size={14} />
      </button>
      <Modal
        open={open}
        onClose={busy ? () => undefined : () => setOpen(false)}
        title={`מחיקת ${candidate.full_name}`}
        subtitle={`מספר אישי ${candidate.personal_number}`}
        size="md"
        footer={
          <>
            <button
              type="button"
              className={buttonClass({ variant: "secondary" })}
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              ביטול
            </button>
            <button
              type="button"
              className="ds-focus inline-flex items-center justify-center gap-1.5 rounded-control bg-tone-danger px-4 py-2.5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50"
              disabled={busy}
              onClick={() => void remove()}
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
              מחיקה לצמיתות
            </button>
          </>
        }
      >
        <div className="space-y-4" dir="rtl">
          <div className="flex items-start gap-3 rounded-lg bg-tone-danger-soft px-4 py-3.5">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-tone-danger-ink" />
            <p className="text-sm font-bold leading-relaxed text-text-primary">
              התיק יימחק לצמיתות ואי אפשר לשחזר אותו: שאלון, ראיונות, הערכות, מבחנים ומסמכים.
            </p>
          </div>
          <p className="text-sm leading-relaxed text-text-secondary">
            משימות שנפתחו על המועמד יישארו ברשימת המשימות.
            {candidate.archived ? null : " כדי רק להסתיר את המועמד ולשמור את התיק, אפשר להעביר אותו לארכיון ממסך המועמדים."}
          </p>
        </div>
      </Modal>
    </>
  );
}
