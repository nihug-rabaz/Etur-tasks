import { dovrutFetch } from "@/modules/dovrut/lib/dovrut-fetch";

/** Links made since the page was loaded: reopening the same briefing does not store it again. */
const links = new Map<string, Promise<string>>();

/** `content` is everything the PDF shows; the link is reused as long as it did not change. */
export function briefingLink(conceptId: string, content: string, file: File): Promise<string> {
  const key = `${conceptId}\n${content}`;
  const known = links.get(key);
  if (known) return known;
  const body = new FormData();
  body.set("file", file);
  const link = dovrutFetch<{ url: string }>(`/api/dovrut/concepts/${conceptId}/briefing-link`, {
    method: "POST",
    body,
  }).then((data) => data.url);
  links.set(key, link);
  link.catch(() => links.delete(key));
  return link;
}
