import { jsPDF } from "jspdf";
import { domToJpeg } from "modern-screenshot";

const PAGE_WIDTH_MM = 210;
const PAGE_MIN_HEIGHT_MM = 297;

/** One continuous page, so nothing is cut in the middle and it is easy to read on a phone. */
export async function buildBriefingPdf(element: HTMLElement, itemName: string): Promise<File> {
  await document.fonts.ready;
  const { width, height } = element.getBoundingClientRect();
  const image = await domToJpeg(element, { scale: 2, quality: 0.92, backgroundColor: "#ffffff" });
  const imageHeight = (height / width) * PAGE_WIDTH_MM;
  const pageHeight = Math.max(PAGE_MIN_HEIGHT_MM, imageHeight);
  const pdf = new jsPDF({ unit: "mm", format: [PAGE_WIDTH_MM, pageHeight], orientation: "portrait" });
  pdf.addImage(image, "JPEG", 0, 0, PAGE_WIDTH_MM, imageHeight);
  const safeName = itemName.replace(/[\\/:*?"<>|]/g, " ").trim().slice(0, 60);
  return new File([pdf.output("blob")], `תדרוך - ${safeName}.pdf`, { type: "application/pdf" });
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
