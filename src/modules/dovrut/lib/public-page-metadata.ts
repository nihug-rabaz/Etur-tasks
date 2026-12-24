import type { Metadata } from "next";

/** Pages that open from a WhatsApp link: what the preview under the link shows. */
export function publicPageMetadata(title: string, description: string): Metadata {
  return {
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
}
