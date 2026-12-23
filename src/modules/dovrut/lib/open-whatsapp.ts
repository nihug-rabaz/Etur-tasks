/**
 * Opens a wa.me link after an async call. Phones block new windows that were not opened directly
 * by the tap, so there the link replaces the page: WhatsApp opens and the app stays behind it.
 */
export function openWhatsApp(fullUrl: string, copied = false): void {
  const url = needsPaste(fullUrl, copied) ? fullUrl.split("?")[0] : fullUrl;
  if (!window.matchMedia("(pointer: coarse)").matches) {
    const opened = window.open(url, "_blank");
    if (opened) {
      opened.opener = null;
      return;
    }
  }
  window.location.href = url;
}

/** Links this long are refused or cut, so WhatsApp opens empty and the text is pasted. */
const MAX_LINK_LENGTH = 7000;

export function needsPaste(url: string, copied: boolean): boolean {
  return copied && url.length > MAX_LINK_LENGTH;
}

export const PASTE_HINT = "ההודעה ארוכה מדי לקישור, אז היא הועתקה. הדביקו אותה בשיחה.";

/** Best effort: the clipboard can be refused when the tap was too long ago. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
