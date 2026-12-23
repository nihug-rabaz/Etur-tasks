"use client";

import { Download, Share2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BriefingPrintSheet,
  type BriefingSection,
} from "@/modules/dovrut/components/briefing-print-sheet";
import { WhatsAppIcon } from "@/modules/dovrut/components/whatsapp-icon";
import { buildBriefingPdf, downloadFile } from "@/modules/dovrut/lib/briefing-pdf";
import { openWhatsApp } from "@/modules/dovrut/lib/open-whatsapp";
import { fieldClass, primaryButtonClass, secondaryButtonClass } from "@/modules/dovrut/lib/ui";
import { buildWaMeUrl, normalizeWaPhone } from "@/modules/dovrut/lib/wa-me";
import type { DovrutConcept } from "@/modules/dovrut/types";

/** The briefing on screen, and in "send" mode also the ways to send it as a PDF. */
export function BriefingDialog({
  concept,
  notes,
  interviewees,
  sections,
  mode,
  onClose,
}: {
  concept: DovrutConcept;
  notes: string;
  interviewees: string[];
  sections: BriefingSection[];
  mode: "view" | "send";
  onClose: () => void;
}) {
  const sheetRef = useRef<HTMLElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const [phone, setPhone] = useState("");
  const [hint, setHint] = useState("");

  // Built ahead of the tap: phones allow sharing only right after one.
  useEffect(() => {
    let cancelled = false;
    setFile(null);
    setFailed(false);
    const timer = setTimeout(() => {
      if (!sheetRef.current) return;
      buildBriefingPdf(sheetRef.current, concept.name)
        .then((next) => {
          if (!cancelled) setFile(next);
        })
        .catch((error) => {
          console.error("[dovrut-briefing-pdf]", error);
          if (!cancelled) setFailed(true);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [concept, notes, sections]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const canShare = Boolean(
    file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] }),
  );

  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: `תדרוך: ${concept.name}` });
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") {
        downloadFile(file);
        setHint("השיתוף לא נפתח, אז הקובץ ירד למכשיר.");
      }
    }
  };

  const sendToPhone = () => {
    if (!file) return;
    if (normalizeWaPhone(phone).length < 11) {
      setHint("מספר הטלפון לא מלא");
      return;
    }
    downloadFile(file);
    setHint("הקובץ ירד למכשיר. צרפו אותו לשיחה שנפתחה בוואטסאפ.");
    openWhatsApp(buildWaMeUrl(phone, `שלום, מצורף דף תדרוך: ${concept.name}`));
  };

  // In the body, so the floating buttons of the app stay behind it.
  return createPortal(
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="דף תדרוך"
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 print:hidden sm:p-6"
    >
      <button
        type="button"
        aria-label="סגור תדרוך"
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />
      <div className="relative flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-surface-1 shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-surface-2 px-4 py-3">
          <h2 className="text-lg font-extrabold">
            {mode === "send" ? "שליחת תדרוך" : "דף תדרוך"}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!file}
              onClick={() => file && downloadFile(file)}
              className={secondaryButtonClass}
            >
              <Download size={16} aria-hidden />
              {file || failed ? "הורדת PDF" : "מכין PDF…"}
            </button>
            <button
              type="button"
              aria-label="סגור"
              onClick={onClose}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-surface-2"
            >
              <X size={18} />
            </button>
          </div>
        </div>
        {mode === "send" ? (
          <div className="grid gap-3 border-b border-surface-2 p-4">
            {canShare ? (
              <button type="button" onClick={() => void share()} className={primaryButtonClass}>
                <Share2 size={18} aria-hidden />
                שתף PDF ובחר איש קשר
              </button>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                aria-label="מספר טלפון"
                placeholder="או מספר טלפון: 050-0000000"
                inputMode="tel"
                className={`${fieldClass} min-w-0 flex-1 basis-48`}
              />
              <button
                type="button"
                disabled={!file || !phone.trim()}
                onClick={sendToPhone}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                <WhatsAppIcon size={18} />
                פתח שיחה
              </button>
            </div>
            {hint ? <p className="text-sm font-semibold text-accent-primary">{hint}</p> : null}
          </div>
        ) : null}
        {failed ? (
          <p className="px-4 pt-3 text-sm font-semibold text-rose-600">
            יצירת ה-PDF נכשלה. אפשר לסגור ולנסות שוב.
          </p>
        ) : null}
        <div className="min-h-0 flex-1 overflow-y-auto bg-surface-2/50 p-3 sm:p-4">
          <BriefingPrintSheet
            ref={sheetRef}
            concept={concept}
            notes={notes}
            interviewees={interviewees}
            sections={sections}
            variant="screen"
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
