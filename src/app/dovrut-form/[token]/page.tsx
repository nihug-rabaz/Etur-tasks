import { notFound } from "next/navigation";
import { ItemIntakeForm } from "@/modules/dovrut/components/forms/item-intake-form";
import { publicPageMetadata } from "@/modules/dovrut/lib/public-page-metadata";
import { DovrutItemFormService } from "@/modules/dovrut/services/item-form.service";

export const metadata = publicPageMetadata(
  "אייטם חדש · דוברות הרבנות הצבאית",
  "למילוי הפרטים ושליחה לדוברות",
  { url: "/og-item-form.jpg", alt: "אייטם חדש לדוברות הרבנות הצבאית" },
);

/** For someone outside the system. They have no user, so the link itself opens the form. */
export default async function DovrutItemFormPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const form = await new DovrutItemFormService().getByToken(token);
  if (!form) notFound();
  return <ItemIntakeForm token={token} source={form.name} />;
}
