import type { ReactNode } from "react";
import { publicPageMetadata } from "@/modules/dovrut/lib/public-page-metadata";

export const metadata = publicPageMetadata(
  "אייטמים לאישור · דוברות הרבנות הצבאית",
  "לצפייה באייטמים ולאישור",
);

export default function DovrutApproveLayout({ children }: { children: ReactNode }) {
  return children;
}
