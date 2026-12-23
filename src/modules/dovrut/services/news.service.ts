/** Social networks and forums: posts and comments, not news. */
const NON_NEWS_HOSTS = [
  "facebook.com", "fb.com", "instagram.com", "threads.net", "twitter.com", "x.com",
  "tiktok.com", "youtube.com", "youtu.be", "reddit.com", "linkedin.com", "t.me",
  "telegram.me", "telegram.org", "pinterest.com", "whatsapp.com", "quora.com",
  "rotter.net", "fxp.co.il", "tapuz.co.il",
];

function isNewsHost(host: string): boolean {
  const value = host.toLowerCase().replace(/^www\./, "");
  return !NON_NEWS_HOSTS.some((blocked) => value === blocked || value.endsWith(`.${blocked}`));
}

function isCommentUrl(url: string): boolean {
  return /[#?&/](comment|comments|reply|talkback)s?([-_=/]|$)/i.test(url);
}

const DAY_MS = 24 * 60 * 60 * 1000;

function toIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

export interface DovrutNewsArticle {
  id: string;
  title: string;
  description: string;
  url: string;
  publishedAt: string | null;
  source: string;
  imageUrl: string | null;
}

export class DovrutNewsService {
  /**
   * Articles published in the last day, for the automatic watch. An article without a known
   * publish date is dropped: search engines report an old page as new when someone comments on it.
   */
  public async searchFresh(q: string): Promise<DovrutNewsArticle[]> {
    const results = await Promise.allSettled([
      this.searchWithGoogleNewsRss({ q, dateFilter: "day" }),
      this.search({ q, dateFilter: "day" }),
    ]);
    if (results.every((result) => result.status === "rejected")) {
      throw (results[0] as PromiseRejectedResult).reason;
    }
    const now = Date.now();
    const seen = new Set<string>();
    return results
      .flatMap((result) => (result.status === "fulfilled" ? result.value.articles : []))
      .filter((article) => {
        if (!article.url || !article.publishedAt) return false;
        const age = now - new Date(article.publishedAt).getTime();
        if (age > DAY_MS || age < -DAY_MS) return false;
        if (seen.has(article.url)) return false;
        seen.add(article.url);
        return true;
      });
  }

  public async search(input: {
    q: string;
    dateFilter?: string;
    startDate?: string;
    endDate?: string;
    start?: number;
  }): Promise<{
    articles: {
      id: string;
      title: string;
      description: string;
      url: string;
      publishedAt: string | null;
      source: string;
      imageUrl: string | null;
    }[];
    totalResults: string;
    query: string;
    hasNextPage: boolean;
    nextStartIndex: number;
    currentStart: number;
  }> {
    const apiKey =
      process.env.GOOGLE_CUSTOM_SEARCH_API?.trim() ||
      process.env.GOOGLE_CSE_API_KEY?.trim() ||
      "";
    const engineId =
      process.env.GOOGLE_CUSTOM_SEARCH_ENGINE_ID?.trim() ||
      process.env.GOOGLE_CSE_CX?.trim() ||
      "";

    if (apiKey && engineId) {
      return this.searchWithCustomSearch(input, apiKey, engineId);
    }
    return this.searchWithGoogleNewsRss(input);
  }

  private async searchWithCustomSearch(
    input: {
      q: string;
      dateFilter?: string;
      startDate?: string;
      endDate?: string;
      start?: number;
    },
    apiKey: string,
    engineId: string,
  ) {
    const start = Math.max(1, Math.min(91, input.start ?? 1));
    const params = new URLSearchParams({
      key: apiKey,
      cx: engineId,
      q: `"${input.q}"`,
      exactTerms: input.q,
      gl: "il",
      hl: "iw",
      num: "10",
      start: String(start),
    });

    if (input.dateFilter === "day") params.set("dateRestrict", "d1");
    if (input.dateFilter === "week") params.set("dateRestrict", "d7");
    if (input.dateFilter === "month") params.set("dateRestrict", "m1");
    if (input.dateFilter === "year") params.set("dateRestrict", "y1");
    if (input.dateFilter === "custom" && input.startDate && input.endDate) {
      const from = input.startDate.replaceAll("-", "");
      const to = input.endDate.replaceAll("-", "");
      params.set("sort", `date:r:${from}:${to}`);
    }

    const response = await fetch(`https://www.googleapis.com/customsearch/v1?${params.toString()}`);
    if (!response.ok) {
      throw new Error("חיפוש החדשות נכשל (Google CSE)");
    }
    const data = (await response.json()) as {
      items?: {
        title?: string;
        snippet?: string;
        link?: string;
        displayLink?: string;
        pagemap?: {
          cse_image?: { src?: string }[];
          metatags?: Record<string, string>[];
          newsarticle?: { datepublished?: string }[];
        };
      }[];
      searchInformation?: { totalResults?: string };
      queries?: { nextPage?: { startIndex?: number }[] };
    };

    const needle = input.q.toLowerCase();
    const articles = (data.items ?? [])
      .filter((item) => {
        const hay = `${item.title ?? ""} ${item.snippet ?? ""}`.toLowerCase();
        return (
          hay.includes(needle) &&
          isNewsHost(item.displayLink ?? "") &&
          !isCommentUrl(item.link ?? "")
        );
      })
      .map((item, index) => ({
        id: `${start}-${index}`,
        title: item.title ?? "",
        description: item.snippet ?? "",
        url: item.link ?? "",
        publishedAt: toIso(
          item.pagemap?.metatags?.[0]?.["article:published_time"] ??
            item.pagemap?.newsarticle?.[0]?.datepublished,
        ),
        source: item.displayLink ?? "",
        imageUrl: item.pagemap?.cse_image?.[0]?.src ?? null,
      }));

    const nextStartIndex = data.queries?.nextPage?.[0]?.startIndex ?? start + 10;
    return {
      articles,
      totalResults: data.searchInformation?.totalResults ?? "0",
      query: input.q,
      hasNextPage: Boolean(data.queries?.nextPage?.length),
      nextStartIndex,
      currentStart: start,
    };
  }

  private async searchWithGoogleNewsRss(input: {
    q: string;
    dateFilter?: string;
    start?: number;
  }) {
    const start = Math.max(1, input.start ?? 1);
    const pageSize = 10;
    const page = Math.floor((start - 1) / pageSize);
    const when = { day: "1d", week: "7d", month: "30d", year: "1y" }[input.dateFilter ?? ""];
    const query = `"${input.q.replaceAll('"', "")}"${when ? ` when:${when}` : ""}`;
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=he&gl=IL&ceid=IL:he`;
    const response = await fetch(url, {
      headers: { "User-Agent": "etur-tasks-news/1.0" },
    });
    if (!response.ok) {
      throw new Error("חיפוש החדשות נכשל");
    }
    const xml = await response.text();
    const items = this.parseRssItems(xml).filter(
      (item) => isNewsHost(item.host) && !isCommentUrl(item.link),
    );
    const slice = items.slice(page * pageSize, page * pageSize + pageSize);
    const articles = slice.map((item, index) => ({
      id: `${start}-${index}`,
      title: item.title,
      description: item.description,
      url: item.link,
      publishedAt: item.publishedAt,
      source: item.source,
      imageUrl: null as string | null,
    }));

    return {
      articles,
      totalResults: String(items.length),
      query: input.q,
      hasNextPage: (page + 1) * pageSize < items.length,
      nextStartIndex: start + pageSize,
      currentStart: start,
    };
  }

  private parseRssItems(xml: string): Array<{
    title: string;
    description: string;
    link: string;
    publishedAt: string | null;
    source: string;
    host: string;
  }> {
    const items: Array<{
      title: string;
      description: string;
      link: string;
      publishedAt: string | null;
      source: string;
      host: string;
    }> = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
    let match: RegExpExecArray | null;
    while ((match = itemRegex.exec(xml)) !== null) {
      const block = match[1];
      const title = this.readRssTag(block, "title");
      const link = this.readRssTag(block, "link");
      const description = this.stripHtml(this.readRssTag(block, "description"));
      const publishedAt = toIso(this.readRssTag(block, "pubDate"));
      const host = this.hostFromUrl(block.match(/<source[^>]*url="([^"]+)"/i)?.[1] ?? link);
      const source = this.readRssTag(block, "source") || host;
      if (!title || !link) continue;
      items.push({ title, description, link, publishedAt, source, host });
    }
    return items;
  }

  private readRssTag(block: string, tag: string): string {
    const cdata = new RegExp(`<${tag}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>`, "i");
    const plain = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
    const cdataMatch = block.match(cdata);
    if (cdataMatch?.[1]) return cdataMatch[1].trim();
    const plainMatch = block.match(plain);
    return decodeEntities(plainMatch?.[1]?.replace(/<[^>]+>/g, "") ?? "").trim();
  }

  private stripHtml(value: string): string {
    return decodeEntities(value.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  }

  private hostFromUrl(url: string): string {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  }
}
