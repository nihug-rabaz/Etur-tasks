import type { Metadata } from "next";
import type { ReactNode } from "react";

const title = "אייטמים לאישור · דוברות הרבנות הצבאית";
const description = "לצפייה באייטמים ולאישור";

/** What WhatsApp shows under the approval link. */
export const metadata: Metadata = {
  title,
  description,
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    locale: "he_IL",
    siteName: "מדור אומ״ץ",
    title,
    description,
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "מדור אומ״ץ — הרבנות הצבאית",
      },
    ],
  },
};

export default function DovrutApproveLayout({ children }: { children: ReactNode }) {
  return children;
}
