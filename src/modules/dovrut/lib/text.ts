/** One-line summary, cut on a word where possible. */
export function shortBlurb(text: string | null | undefined, max = 90): string {
  const value = (text ?? "").trim().replace(/\s+/g, " ");
  if (value.length <= max) return value;
  const cut = value.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${space > max * 0.6 ? cut.slice(0, space) : cut}…`;
}

const QUOTES = /["'`\u05F3\u05F4\u2018\u2019\u201C\u201D]/g;

/** רס"ן, רס״ן and רסן are the same word in a search. */
export function searchKey(text: string | null | undefined): string {
  return (text ?? "").toLowerCase().replace(QUOTES, "").trim();
}

/** For SQL "ilike": any quote mark in the query matches any quote mark in the text. */
export function likePattern(query: string): string {
  return `%${query.trim().replace(/[\\%_]/g, "\\$&").replace(QUOTES, "_")}%`;
}
