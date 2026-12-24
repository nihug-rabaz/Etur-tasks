import type { BriefingSection } from "@/modules/dovrut/components/briefing-print-sheet";
import type { DovrutConcept } from "@/modules/dovrut/types";

const GROUPS = [
  { kind: "audience", heading: "קהלי יעד" },
  { kind: "domain", heading: "תחומים" },
] as const;

type BriefedItem = Pick<DovrutConcept, "name" | "media_outlet" | "interviewer">;

function headerLines(item: BriefedItem, interviewees: string[]): string[] {
  const lines = ["*דף תדרוך · דוברות הרבנות הצבאית*", `*${item.name}*`];
  if (item.media_outlet || item.interviewer || interviewees.length > 0) lines.push("");
  if (item.media_outlet) lines.push(`מערכת: ${item.media_outlet}`);
  if (item.interviewer) lines.push(`מראיין: ${item.interviewer}`);
  if (interviewees.length > 0) lines.push(`מרואיינים: ${interviewees.join(", ")}`);
  return lines;
}

/** For a briefing that does not fit in a WhatsApp link: the heading and a link to all of it. */
export function buildShortBriefingText(
  item: BriefedItem,
  interviewees: string[],
  pdfUrl?: string | null,
): string {
  const lines = headerLines(item, interviewees);
  if (pdfUrl) lines.push("", "התדרוך המלא, עם כל המסרים:", pdfUrl);
  return lines.join("\n");
}

/** The briefing as a WhatsApp message: all of the sheet as text, then a link to it as a PDF. */
export function buildBriefingText(
  item: BriefedItem,
  interviewees: string[],
  sections: BriefingSection[],
  pdfUrl?: string | null,
): string {
  const lines = headerLines(item, interviewees);
  for (const { kind, heading } of GROUPS) {
    const own = sections.filter((section) => section.kind === kind);
    if (own.length === 0) continue;
    lines.push("", `*${heading}*`);
    for (const section of own) {
      lines.push("", `*${section.title}*`);
      section.messages.forEach((message, index) => {
        const title = message.title?.trim();
        const body = message.body?.trim();
        lines.push(`${index + 1}. ${title && body ? `${title}\n${body}` : title || body || ""}`);
      });
    }
  }
  if (pdfUrl) lines.push("", "רוצים את התדרוך כקובץ PDF? לחצו כאן:", pdfUrl);
  return lines.join("\n");
}
