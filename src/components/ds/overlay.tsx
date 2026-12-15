"use client";

import { useEffect, type ComponentProps, type ReactNode } from "react";
import { Drawer as BaseDrawer } from "@/components/ui/drawer";
import { Modal as BaseModal } from "@/components/ui/modal";

/**
 * Overlays. Both wrap the existing shared primitives (src/components/ui) so every module keeps the
 * same motion and z-index; the DS versions add what the audit found missing:
 *  - Drawer: closes on Escape and has a sticky footer slot for the form's actions.
 *  - Modal: unchanged API, re-exported so screens import overlays from one place.
 */
export function Drawer({
  footer,
  children,
  ...props
}: ComponentProps<typeof BaseDrawer> & { footer?: ReactNode }) {
  const { open, onClose } = props;
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <BaseDrawer {...props}>
      {children}
      {footer ? (
        <div className="sticky bottom-0 -mx-4 mt-6 flex flex-wrap items-center justify-end gap-2 bg-surface-1 px-4 py-3 ds-divider-t sm:-mx-6 sm:px-6">
          {footer}
        </div>
      ) : null}
    </BaseDrawer>
  );
}

export const Modal = BaseModal;
