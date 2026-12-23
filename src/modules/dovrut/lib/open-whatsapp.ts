/**
 * Opens a wa.me link after an async call. Phones block new windows that were not opened directly
 * by the tap, so there the link replaces the page: WhatsApp opens and the app stays behind it.
 */
export function openWhatsApp(url: string): void {
  if (!window.matchMedia("(pointer: coarse)").matches) {
    const opened = window.open(url, "_blank");
    if (opened) {
      opened.opener = null;
      return;
    }
  }
  window.location.href = url;
}

/** Best effort: the clipboard can be refused when the tap was too long ago. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
