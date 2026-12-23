import { createHash } from "node:crypto";
import { BaseService } from "@/services/base.service";
import { AppUrls } from "@/lib/urls/app-urls";
import { DovrutNewsService } from "@/modules/dovrut/services/news.service";
import { DovrutWorkflowSettingsService } from "@/modules/dovrut/services/workflow-settings.service";
import { ModuleRoleService } from "@/shared/services/module-role.service";
import { OneSignalService } from "@/services/onesignal.service";

function urlHash(url: string): string {
  return createHash("sha256").update(url.trim()).digest("hex");
}

export interface DovrutNewsHit {
  url: string;
  title: string;
  keyword: string | null;
  source: string | null;
  description: string | null;
  published_at: string;
  first_seen_at: string;
}

const RECENT_DAYS = 3;

export class DovrutNewsWatchService extends BaseService {
  /** What the watch found in the last days, newest first. */
  public async listRecent(): Promise<DovrutNewsHit[]> {
    const db = this.getDb();
    return db<DovrutNewsHit[]>`
      select url, coalesce(title, url) as title, keyword, source, description,
        published_at, first_seen_at
      from dovrut_news_seen
      where published_at is not null
        and first_seen_at > now() - (${RECENT_DAYS}::int * interval '1 day')
      order by first_seen_at desc, published_at desc
      limit 100
    `;
  }

  public async runScheduledSearch(): Promise<{
    keywords: number;
    newHits: number;
    notified: number;
  }> {
    const settings = await new DovrutWorkflowSettingsService().get();
    const keywords = settings.news_keywords.filter((k) => k.trim().length > 0);
    if (keywords.length === 0) {
      return { keywords: 0, newHits: 0, notified: 0 };
    }

    const news = new DovrutNewsService();
    const db = this.getDb();
    const newArticles: Array<{ title: string; url: string; keyword: string }> = [];

    for (const keyword of keywords) {
      try {
        const articles = await news.searchFresh(keyword);
        for (const article of articles) {
          if (!article.url?.trim()) continue;
          const hash = urlHash(article.url);
          const inserted = await db<{ url: string }[]>`
            insert into dovrut_news_seen (
              url_hash, url, title, keyword, source, description, published_at
            )
            select ${hash}, ${article.url}, ${article.title || null}, ${keyword},
              ${article.source || null}, ${article.description || null},
              ${article.publishedAt}::timestamptz
            where not exists (
              select 1 from dovrut_news_seen
              where title = ${article.title || null}::text
                and first_seen_at > now() - interval '3 days'
            )
            on conflict (url_hash) do nothing
            returning url
          `;
          if (inserted.length > 0) {
            newArticles.push({
              title: article.title || article.url,
              url: article.url,
              keyword,
            });
          }
        }
      } catch (error) {
        console.error("[dovrut-news-watch]", keyword, error);
      }
    }

    let notified = 0;
    if (newArticles.length > 0) {
      try {
        const users = await new ModuleRoleService().listModuleUsers("dovrut");
        const adminIds = users.filter((u) => u.role === "admin").map((u) => u.user_id);
        if (adminIds.length > 0) {
          const origin = AppUrls.getOrigin();
          const url = origin ? `${origin}/dovrut/news?from=push` : undefined;
          const preview = newArticles
            .slice(0, 5)
            .map((a) => `• [${a.keyword}] ${a.title}`)
            .join("\n");
          const text = [
            `דוברות · ${newArticles.length} כתבות חדשות במעקב`,
            preview,
            newArticles.length > 5 ? `ועוד ${newArticles.length - 5}…` : "",
          ]
            .filter(Boolean)
            .join("\n");
          const stats = await new OneSignalService().sendDirectMessages(
            adminIds,
            text,
            url,
          );
          notified = stats.sent;
        }
      } catch (error) {
        console.error("[dovrut-news-watch-notify]", error);
      }
    }

    return {
      keywords: keywords.length,
      newHits: newArticles.length,
      notified,
    };
  }
}
