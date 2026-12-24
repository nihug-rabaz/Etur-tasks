/**
 * Opens a wa.me link after an async call. Phones block new windows that were not opened directly
 * by the tap, so there the link replaces the page: WhatsApp opens and the app stays behind it.
 */
export function openWhatsApp(fullUrl: string, copied = false): void {
  const url = needsPaste(fullUrl, copied) ? chatOnlyUrl(fullUrl) : fullUrl;
  if (!window.matchMedia("(pointer: coarse)").matches) {
    const opened = window.open(url, "_blank");
    if (opened) {
      opened.opener = null;
      return;
    }
  }
  window.location.href = url;
}

/**
 * The chat without the long text. Without a phone and a text wa.me shows WhatsApp's home page and
 * not the list of contacts, so there the first line of the message stays.
 */
function chatOnlyUrl(fullUrl: string): string {
  const url = new URL(fullUrl);
  const firstLine = (url.searchParams.get("text") ?? "").split("\n")[0].slice(0, 200);
  const chat = `${url.origin}${url.pathname}`;
  return url.pathname === "/" ? `${chat}?text=${encodeURIComponent(firstLine)}` : chat;
}

/** Links this long are refused or cut, so WhatsApp opens empty and the text is pasted. */
const MAX_LINK_LENGTH = 7000;

export function isLongLink(url: string): boolean {
  return url.length > MAX_LINK_LENGTH;
}

export function needsPaste(url: string, copied: boolean): boolean {
  return copied && isLongLink(url);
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
