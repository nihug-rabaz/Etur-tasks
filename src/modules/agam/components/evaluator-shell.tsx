"use client";

import type { ReactNode } from "react";
import { FocusedShell } from "@/components/shell/focused-shell";
import type { FrameArea } from "@/components/shell/frame-model";

const EVALUATOR_AREA: FrameArea = {
  key: "agam",
  label: "מעריכים",
  description: "מועמדי המחזור הפעיל — ראיונות והערכות",
  href: "/agam/evaluate",
  tabs: [{ label: "מעריכים", href: "/agam/evaluate" }],
};

/** Focused chrome for evaluators (ממיינים): the platform frame without module switching — crumbs and "חזרה" included. */
export function EvaluatorShell({
  children,
  userLabel,
  banner,
}: {
  children: ReactNode;
  userLabel: string | null;
  banner?: ReactNode;
}) {
  return (
    <FocusedShell
      area={EVALUATOR_AREA}
      moduleLabel="קצינים"
      labels={{ interview: "ראיון", evaluation: "הערכה" }}
      userLabel={userLabel}
      signOutUrl="/agam/evaluator"
      banner={banner}
    >
      {children}
    </FocusedShell>
  );
}
