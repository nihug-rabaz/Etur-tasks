import type { DovrutConcept } from "@/modules/dovrut/types";

/** The WhatsApp message of a briefing: what it is about, and a link to the briefing page. */
export function buildBriefingText(
  item: Pick<DovrutConcept, "name" | "media_outlet" | "interviewer">,
  interviewees: string[],
  url: string,
): string {
  return [
    "*דף תדרוך · דוברות הרבנות הצבאית*",
    `*${item.name}*`,
    item.media_outlet ? `מערכת: ${item.media_outlet}` : "",
    item.interviewer ? `מראיין: ${item.interviewer}` : "",
    interviewees.length > 0 ? `מרואיינים: ${interviewees.join(", ")}` : "",
    `\nלצפייה בתדרוך: ${url}`,
  ]
    .filter(Boolean)
    .join("\n");
}
