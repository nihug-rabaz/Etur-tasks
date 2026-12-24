import { notFound } from "next/navigation";
import { z } from "zod";
import { BriefingPrintSheet } from "@/modules/dovrut/components/briefing-print-sheet";
import { publicPageMetadata } from "@/modules/dovrut/lib/public-page-metadata";
import { DovrutFileService } from "@/modules/dovrut/services/file.service";

export const metadata = publicPageMetadata(
  "דף תדרוך · דוברות הרבנות הצבאית",
  "לצפייה בתדרוך ובמסרים",
);

/** The briefing sheet for the interviewees. They have no user, so the link itself opens it. */
export default async function DovrutBriefingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const briefing = z.string().uuid().safeParse(id).success
    ? await new DovrutFileService().getBriefing(id)
    : null;
  if (!briefing) notFound();
  return (
    <main
      dir="rtl"
      className="min-h-screen bg-gradient-to-b from-sky-50 to-slate-100 px-3 py-4 dark:from-slate-900 dark:to-black sm:py-10"
    >
      <div className="mx-auto w-full max-w-3xl overflow-hidden rounded-3xl shadow-xl">
        <BriefingPrintSheet
          concept={briefing}
          interviewees={briefing.interviewees}
          sections={briefing.sections}
          variant="screen"
        />
      </div>
    </main>
  );
}
