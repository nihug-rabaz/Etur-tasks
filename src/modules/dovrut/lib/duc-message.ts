import { buildInquiryParagraph } from "@/modules/dovrut/lib/inquiry-subjects";
import type { DovrutInquirySubject } from "@/modules/dovrut/types";

/** The paragraphs format the IDF spokesperson (דו״צ) is used to receive. */
export function buildDucMessage(
  heading: string[],
  people: Array<{ name: string; subject: DovrutInquirySubject | null }>,
): string {
  const lines = [...heading, ""];
  if (people.length === 0) lines.push("אין מרואיינים באייטם זה.");
  for (const { name, subject } of people) {
    lines.push(`*${name}*`);
    lines.push((subject && buildInquiryParagraph(subject).trim()) || "(אין כרטיס גורם תחקור תואם)");
    lines.push("");
  }
  return lines.join("\n").trim();
}
