export type ParentKind = "project" | "campaign";

export const CHILD_CLOSED_EVENT = "dovrut:child-closed";

/** Call after an item / project was completed or deleted: its parent may have nothing open left. */
export function notifyChildClosed(kind: ParentKind, id: string | null | undefined) {
  if (!id) return;
  window.dispatchEvent(new CustomEvent(CHILD_CLOSED_EVENT, { detail: { kind, id } }));
}
