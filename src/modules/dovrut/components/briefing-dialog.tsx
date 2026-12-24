"use client";

import { Download, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BriefingPrintSheet } from "@/modules/dovrut/components/briefing-print-sheet";
import { WhatsAppIcon } from "@/modules/dovrut/components/whatsapp-icon";
import { briefingLink } from "@/modules/dovrut/lib/briefing-link";
import { buildBriefingPdf, downloadFile } from "@/modules/dovrut/lib/briefing-pdf";
import { buildBriefingText } from "@/modules/dovrut/lib/briefing-text";
import type { BriefingSection } from "@/modules/dovrut/lib/item-messages";
import { openWhatsApp } from "@/modules/dovrut/lib/open-whatsapp";
import { secondaryButtonClass } from "@/modules/dovrut/lib/ui";
import { buildWaMeUrl } from "@/modules/dovrut/lib/wa-me";
import type { DovrutConcept } from "@/modules/dovrut/types";

/** The briefing on screen, and in "send" mode also the ways to send it. */
export function BriefingDialog({
  concept,
  interviewees,
  sections,
  mode,
  onClose,
}: {
  concept: DovrutConcept;
  interviewees: string[];
  sections: BriefingSection[];
  mode: "view" | "send";
  onClose: () => void;
}) {
  const sheetRef = useRef<HTMLElement | null>(null);
  const [hint, setHint] = useState("");

  const empty = sections.length === 0;
  /** Everything the sheet shows. The PDF and the link belong to one content only. */
  const content = JSON.stringify([
    concept.name,
    concept.media_outlet,
    concept.interviewer,
    interviewees,
    sections.map((section) => [section.title, section.messages.map((row) => [row.title, row.body])]),
  ]);
  const [built, setBuilt] = useState<{ content: string; file: File | null } | null>(null);
  const current = built?.content === content ? built : null;
  const file = current?.file ?? null;
  const failed = Boolean(current && !current.file);
  const [made, setMade] = useState<{ content: string; url: string } | null>(null);
  /** null while it is being made; "" when it could not be made. */
  const link = made?.content === content ? made.url : null;

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!sheetRef.current) return;
      buildBriefingPdf(sheetRef.current, concept.name)
        .then((next) => {
          if (!cancelled) setBuilt({ content, file: next });
        })
        .catch((error) => {
          console.error("[dovrut-briefing-pdf]", error);
          if (!cancelled) setBuilt({ content, file: null });
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [concept.name, content]);

  // Made ahead of the tap: phones open WhatsApp only right after one.
  useEffect(() => {
    if (mode !== "send" || empty) return;
    let cancelled = false;
    briefingLink(concept.id, content)
      .catch((error) => {
        console.error("[dovrut-briefing-link]", error);
        return "";
      })
      .then((url) => {
        if (!cancelled) setMade({ content, url });
      });
    return () => {
      cancelled = true;
    };
  }, [mode, empty, concept.id, content]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const send = () => {
    if (!link) return;
    setHint("וואטסאפ נפתח עם ההודעה. בחרו למי לשלוח ולחצו שם על שליחה.");
    // No phone: WhatsApp opens with the text ready and asks for the contact.
    openWhatsApp(buildWaMeUrl("", buildBriefingText(concept, interviewees, link)));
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
            <button
              type="button"
              disabled={empty || !link}
              onClick={send}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-base font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              <WhatsAppIcon size={20} />
              {!empty && link === null ? "מכין את הקישור…" : "שלח תדרוך בוואטסאפ"}
            </button>
            <p className="text-center text-xs text-text-secondary">
              {empty
                ? "אין עדיין מסרים לקהלים ולתחומים של האייטם"
                : "נשלחת הודעה עם קישור. הוא פותח את דף התדרוך בטלפון, בלי התחברות, ופעיל 30 יום."}
            </p>
            {link === "" ? (
              <p className="text-sm font-semibold text-rose-600">
                הקישור לתדרוך לא נוצר. סגרו את החלון ונסו שוב.
              </p>
            ) : null}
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
