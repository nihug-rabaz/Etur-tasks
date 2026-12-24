import { del, get, head } from "@vercel/blob";
import { BaseService } from "@/services/base.service";
import { Env } from "@/lib/env";
import type { BriefingSection } from "@/modules/dovrut/lib/item-messages";
import { VIDEO_TYPES } from "@/modules/dovrut/lib/video-types";

export interface DovrutFile {
  id: string;
  concept_id: string;
  name: string;
  content_type: string;
  size: number;
  blob_url: string | null;
}

const MB = 1024 * 1024;

export class DovrutFileError extends Error {}

/** A briefing goes to people outside the system, so its link stops working after a while. */
const BRIEFING_LINK_DAYS = 30;
/** Links that were sent before the briefing page existed open a PDF. */
const PDF_TYPE = "application/pdf";
const BRIEFING_TYPE = "application/json";

/** What the page behind a briefing link shows: the briefing as it was when it was sent. */
export interface DovrutBriefing {
  name: string;
  media_outlet: string | null;
  interviewer: string | null;
  interviewees: string[];
  sections: BriefingSection[];
}

/**
 * Files of items. Videos of social items: a private blob, or the database when no blob store is
 * configured. Briefings are small, and always in the database.
 */
export class DovrutFileService extends BaseService {
  /**
   * A store of its own. The usual BLOB_READ_WRITE_TOKEN would also move the officers' documents,
   * the notification images and the dev-feedback attachments out of the database.
   */
  public static blobToken(): string | undefined {
    return Env.get("DOVRUT_READ_WRITE_TOKEN") || undefined;
  }

  public static maxBytes(): number {
    // Without a blob store the file passes through the server, which refuses larger requests.
    return DovrutFileService.blobToken() ? 300 * MB : 4 * MB;
  }

  /**
   * One store serves every environment, each under its own folder ("preview/", "production/"), so
   * the test files can be deleted together. VERCEL_ENV and not NODE_ENV: that one says
   * "production" on previews too.
   */
  public static blobPrefix(conceptId: string): string {
    return `${Env.get("VERCEL_ENV") || "local"}/dovrut/${conceptId}/`;
  }

  public async getById(id: string): Promise<DovrutFile | null> {
    const db = this.getDb();
    const rows = await db<DovrutFile[]>`
      select id, concept_id, name, content_type, size::float8 as size, blob_url
      from dovrut_files where id = ${id} limit 1
    `;
    return rows[0] ?? null;
  }

  public async saveToDatabase(conceptId: string, file: File, createdBy: string): Promise<string> {
    const type = file.type.split(";")[0];
    if (!VIDEO_TYPES.includes(type)) throw new DovrutFileError("אפשר להעלות רק קובץ וידאו");
    if (file.size === 0) throw new DovrutFileError("הקובץ ריק");
    if (file.size > DovrutFileService.maxBytes()) throw new DovrutFileError("הקובץ גדול מדי");
    const data = Buffer.from(await file.arrayBuffer()).toString("base64");
    const db = this.getDb();
    const rows = await db<{ id: string }[]>`
      insert into dovrut_files (concept_id, name, content_type, size, data_base64, created_by)
      values (${conceptId}, ${file.name.slice(0, 200)}, ${type}, ${file.size}, ${data}, ${createdBy})
      returning id
    `;
    return rows[0].id;
  }

  public async saveBriefing(
    conceptId: string,
    briefing: DovrutBriefing,
    createdBy: string,
  ): Promise<string> {
    const bytes = Buffer.from(JSON.stringify(briefing));
    const db = this.getDb();
    await db`
      delete from dovrut_files
      where content_type in (${PDF_TYPE}, ${BRIEFING_TYPE})
        and created_at < now() - make_interval(days => ${BRIEFING_LINK_DAYS})
    `;
    const rows = await db<{ id: string }[]>`
      insert into dovrut_files (concept_id, name, content_type, size, data_base64, created_by)
      values (
        ${conceptId}, ${briefing.name.slice(0, 200)}, ${BRIEFING_TYPE}, ${bytes.length},
        ${bytes.toString("base64")}, ${createdBy}
      )
      returning id
    `;
    return rows[0].id;
  }

  /** The briefing behind a link, or null when the link expired or the item was deleted. */
  public async getBriefing(id: string): Promise<DovrutBriefing | null> {
    const db = this.getDb();
    const rows = await db<{ data_base64: string }[]>`
      select f.data_base64
      from dovrut_files f
      join dovrut_concepts c on c.id = f.concept_id and c.deleted_at is null
      where f.id = ${id} and f.content_type = ${BRIEFING_TYPE}
        and f.created_at >= now() - make_interval(days => ${BRIEFING_LINK_DAYS})
      limit 1
    `;
    if (!rows[0]) return null;
    return JSON.parse(Buffer.from(rows[0].data_base64, "base64").toString("utf8")) as DovrutBriefing;
  }

  /** Only a PDF whose link is still valid: this is what the public route may serve. */
  public async getBriefingPdf(id: string): Promise<DovrutFile | null> {
    const db = this.getDb();
    const rows = await db<DovrutFile[]>`
      select id, concept_id, name, content_type, size::float8 as size, blob_url
      from dovrut_files
      where id = ${id} and content_type = ${PDF_TYPE}
        and created_at >= now() - make_interval(days => ${BRIEFING_LINK_DAYS})
      limit 1
    `;
    return rows[0] ?? null;
  }

  /** The browser uploaded straight to the blob store; the store is asked what really arrived. */
  public async registerBlob(
    conceptId: string,
    url: string,
    name: string,
    createdBy: string,
  ): Promise<string> {
    const blob = await head(url, { token: DovrutFileService.blobToken() }).catch(() => null);
    if (!blob || !blob.pathname.startsWith(DovrutFileService.blobPrefix(conceptId))) {
      throw new DovrutFileError("הקובץ לא נמצא, נסו להעלות שוב");
    }
    const db = this.getDb();
    const rows = await db<{ id: string }[]>`
      insert into dovrut_files (concept_id, name, content_type, size, blob_url, created_by)
      values (
        ${conceptId}, ${name.slice(0, 200)}, ${blob.contentType}, ${blob.size}, ${blob.url}, ${createdBy}
      )
      returning id
    `;
    return rows[0].id;
  }

  /** Removes the videos of an item, except the one it uses now. */
  public async removeOthers(conceptId: string, keepId: string | null): Promise<void> {
    const db = this.getDb();
    const rows = await db<{ blob_url: string | null }[]>`
      delete from dovrut_files
      where concept_id = ${conceptId} and content_type not in (${PDF_TYPE}, ${BRIEFING_TYPE})
        and (${keepId}::uuid is null or id <> ${keepId}::uuid)
      returning blob_url
    `;
    const urls = rows.flatMap((row) => (row.blob_url ? [row.blob_url] : []));
    if (urls.length === 0) return;
    await del(urls, { token: DovrutFileService.blobToken() }).catch((error) =>
      console.error("[dovrut-files] blob delete failed", error),
    );
  }

  /** Supports Range requests: iPhones do not play a video without them. */
  public async respond(file: DovrutFile, request: Request): Promise<Response> {
    const range = request.headers.get("range");
    const headers = new Headers({
      "Content-Type": file.content_type,
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    });
    if (file.blob_url) {
      const blob = await get(file.blob_url, {
        access: "private",
        token: DovrutFileService.blobToken(),
        headers: range ? { Range: range } : undefined,
      });
      if (!blob?.stream) return new Response("Not found", { status: 404 });
      const contentRange = blob.headers.get("content-range");
      const length = blob.headers.get("content-length");
      if (contentRange) headers.set("Content-Range", contentRange);
      if (length) headers.set("Content-Length", length);
      return new Response(blob.stream, { status: contentRange ? 206 : 200, headers });
    }

    const db = this.getDb();
    const rows = await db<{ data_base64: string | null }[]>`
      select data_base64 from dovrut_files where id = ${file.id} limit 1
    `;
    const bytes = new Uint8Array(Buffer.from(rows[0]?.data_base64 ?? "", "base64"));
    const match = range?.match(/^bytes=(\d*)-(\d*)$/);
    if (!match || (!match[1] && !match[2])) {
      headers.set("Content-Length", String(bytes.length));
      return new Response(bytes, { headers });
    }
    const start = match[1] ? Number(match[1]) : Math.max(0, bytes.length - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(Number(match[2]), bytes.length - 1) : bytes.length - 1;
    if (start > end) {
      headers.set("Content-Range", `bytes */${bytes.length}`);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", `bytes ${start}-${end}/${bytes.length}`);
    headers.set("Content-Length", String(end - start + 1));
    return new Response(bytes.slice(start, end + 1), { status: 206, headers });
  }
}
