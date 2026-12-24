"use client";

import { Download, Share2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BriefingPrintSheet,
  type BriefingSection,
} from "@/modules/dovrut/components/briefing-print-sheet";
import { WhatsAppIcon } from "@/modules/dovrut/components/whatsapp-icon";
import { briefingLink } from "@/modules/dovrut/lib/briefing-link";
import { buildBriefingPdf, downloadFile } from "@/modules/dovrut/lib/briefing-pdf";
import { buildBriefingText, buildShortBriefingText } from "@/modules/dovrut/lib/briefing-text";
import { copyText, isLongLink, openWhatsApp } from "@/modules/dovrut/lib/open-whatsapp";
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

  const text = buildBriefingText(concept, interviewees, sections);
  const empty = sections.length === 0;
  /** Everything the sheet shows. The PDF and the link belong to one content only. */
  const content = text;
  const [built, setBuilt] = useState<{ content: string; file: File | null } | null>(null);
  const current = built?.content === content ? built : null;
  const file = current?.file ?? null;
  const failed = Boolean(current && !current.file);
  const [made, setMade] = useState<{ content: string; url: string } | null>(null);
  /** null while it is being made; "" when it could not be made. */
  const link = made?.content === content ? made.url : null;

  // Built ahead of the tap: phones allow sharing only right after one.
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

  // Also ahead of the tap, so WhatsApp opens at once and the text can still be copied.
  useEffect(() => {
    if (mode !== "send" || empty || !file) return;
    let cancelled = false;
    briefingLink(concept.id, content, file)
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
  }, [mode, empty, file, concept.id, content]);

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

  const preparing = !empty && !failed && link === null;

  const message = buildBriefingText(concept, interviewees, sections, link);
  // Too long for a WhatsApp link: a short message with a link to the whole briefing goes instead.
  const long = isLongLink(buildWaMeUrl("", message));

  const sendText = async () => {
    const copied = await copyText(message);
    // No phone: WhatsApp opens with the text ready and asks for the contact.
    const url = buildWaMeUrl(
      "",
      long ? buildShortBriefingText(concept, interviewees, link) : message,
    );
    setHint(
      [
        "וואטסאפ נפתח עם ההודעה. בחרו למי לשלוח ולחצו שם על שליחה.",
        link ? "" : "הקישור ל-PDF לא נוצר.",
        long && copied ? "כל הטקסט הועתק, ואפשר להדביק אותו בשיחה." : "",
        long && !copied && !link ? "כדי לשלוח את כל התדרוך הורידו את ה-PDF וצרפו אותו." : "",
      ]
        .filter(Boolean)
        .join(" "),
    );
    openWhatsApp(url);
  };

  const share = async () => {
    if (!file) return;
    // Started before the share menu opens; it takes the focus the clipboard needs.
    const copying = copyText(text);
    try {
      await navigator.share({ files: [file], title: `תדרוך: ${concept.name}` });
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") {
        downloadFile(file);
        setHint("השיתוף לא נפתח, אז הקובץ ירד למכשיר.");
      }
      return;
    }
    if (await copying) setHint("הטקסט הועתק, אפשר להדביק אותו בשיחה ליד הקובץ.");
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
              disabled={empty || preparing}
              onClick={() => void sendText()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-base font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              <WhatsAppIcon size={20} />
              {preparing ? "מכין את ההודעה…" : "שלח תדרוך בוואטסאפ"}
            </button>
            <p className="text-center text-xs text-text-secondary">
              {empty
                ? "אין עדיין מסרים לקהלים ולתחומים של האייטם"
                : long
                  ? "התדרוך ארוך מדי להודעה אחת, אז נשלחת הודעה קצרה עם קישור לתדרוך המלא (פעיל 30 יום). הטקסט המלא מועתק, למי שרוצה להדביק."
                  : "נשלח כל התדרוך כהודעה, ובסופה קישור לאותו תדרוך כ-PDF (פעיל 30 יום)"}
            </p>
            {canShare ? (
              <button
                type="button"
                disabled={empty}
                onClick={() => void share()}
                className={secondaryButtonClass}
              >
                <Share2 size={18} aria-hidden />
                שתף כקובץ PDF (הטקסט יועתק)
              </button>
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
