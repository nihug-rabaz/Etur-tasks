"use client";

import { upload } from "@vercel/blob/client";
import { Upload } from "lucide-react";
import { useRef, useState } from "react";
import { dovrutFetch } from "@/modules/dovrut/lib/dovrut-fetch";
import { isVideoItem } from "@/modules/dovrut/lib/item-display";
import { fieldClass, primaryButtonClass, secondaryButtonClass } from "@/modules/dovrut/lib/ui";
import type { DovrutConcept } from "@/modules/dovrut/types";

/** The content the spokesperson approves: the text of a post, or a video file. */
export function SocialContent({
  concept,
  text,
  onTextChange,
  onSaveText,
  onConceptChange,
  canEdit,
  saving,
}: {
  concept: DovrutConcept;
  text: string;
  onTextChange: (text: string) => void;
  onSaveText: () => void;
  onConceptChange: (concept: DovrutConcept) => void;
  canEdit: boolean;
  saving: boolean;
}) {
  const [aiBusy, setAiBusy] = useState(false);
  const [error, setError] = useState("");
  const editable = canEdit && !concept.archived_at;
  const inReview =
    Boolean(concept.approval_dispatch_sent_at) || concept.approval_status === "approved";

  const improve = async () => {
    setAiBusy(true);
    setError("");
    try {
      const data = await dovrutFetch<{ text?: string }>("/api/dovrut/ai/wording", {
        method: "POST",
        body: JSON.stringify({ text, audience: concept.target_audiences?.[0] }),
      });
      if (data.text) onTextChange(data.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ניסוח AI נכשל");
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {isVideoItem(concept) ? (
        <VideoField concept={concept} editable={editable} onConceptChange={onConceptChange} />
      ) : editable ? (
        <>
          <textarea
            value={text}
            onChange={(event) => onTextChange(event.target.value)}
            aria-label="תוכן הפוסט"
            placeholder="כתבו כאן את תוכן הפוסט"
            className={`${fieldClass} min-h-40 resize-y leading-relaxed`}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving || text.trim() === (concept.draft_text ?? "").trim()}
              onClick={onSaveText}
              className={primaryButtonClass}
            >
              שמור
            </button>
            <button
              type="button"
              disabled={aiBusy || !text.trim()}
              onClick={() => void improve()}
              className={secondaryButtonClass}
            >
              {aiBusy ? "מנסח…" : "שפר ניסוח (AI)"}
            </button>
          </div>
        </>
      ) : (
        <p className="whitespace-pre-wrap break-words text-base leading-relaxed text-text-primary">
          {concept.draft_text?.trim() || "אין עדיין תוכן"}
        </p>
      )}
      {editable && inReview ? (
        <p className="text-sm text-text-secondary">שינוי התוכן יבטל את האישור, ויהיה צריך לשלוח שוב.</p>
      ) : null}
      {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
    </div>
  );
}

function VideoField({
  concept,
  editable,
  onConceptChange,
}: {
  concept: DovrutConcept;
  editable: boolean;
  onConceptChange: (concept: DovrutConcept) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const fileId = concept.draft_videos?.[0];
  const endpoint = `/api/dovrut/concepts/${concept.id}/video`;

  const send = async (file: File) => {
    setError("");
    setProgress(0);
    try {
      const target = await dovrutFetch<{ direct: boolean; maxBytes: number; prefix: string }>(endpoint);
      if (file.size > target.maxBytes) {
        throw new Error(`הקובץ גדול מדי, אפשר עד ${Math.round(target.maxBytes / 1024 / 1024)}MB`);
      }
      let concept: DovrutConcept;
      if (target.direct) {
        const extension = file.name.match(/\.[a-z0-9]{2,5}$/i)?.[0] ?? ".mp4";
        const blob = await upload(`${target.prefix}video${extension}`, file, {
          access: "private",
          handleUploadUrl: endpoint,
          contentType: file.type,
          multipart: true,
          onUploadProgress: ({ percentage }) => setProgress(percentage),
        });
        ({ concept } = await dovrutFetch<{ concept: DovrutConcept }>(endpoint, {
          method: "POST",
          body: JSON.stringify({ url: blob.url, name: file.name }),
        }));
      } else {
        const form = new FormData();
        form.set("file", file);
        const response = await fetch(endpoint, { method: "POST", body: form });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error ?? "העלאת הסרטון נכשלה");
        concept = data.concept;
      }
      onConceptChange(concept);
    } catch (err) {
      setError(err instanceof Error ? err.message : "העלאת הסרטון נכשלה");
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-3">
      {fileId ? (
        <video
          key={fileId}
          src={`/api/dovrut/files/${fileId}`}
          controls
          playsInline
          preload="metadata"
          className="max-h-[28rem] w-full rounded-2xl bg-black"
        />
      ) : null}
      {editable ? (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="video/*"
            className="sr-only"
            aria-label="קובץ וידאו"
            tabIndex={-1}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void send(file);
            }}
          />
          <button
            type="button"
            disabled={progress !== null}
            onClick={() => inputRef.current?.click()}
            className={
              fileId
                ? secondaryButtonClass
                : "flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-accent-primary/40 bg-accent-primary/5 px-4 py-8 text-base font-extrabold text-accent-primary transition hover:bg-accent-primary/10 disabled:opacity-60"
            }
          >
            <Upload size={fileId ? 16 : 26} aria-hidden />
            {progress !== null
              ? progress > 0
                ? `מעלה… ${Math.round(progress)}%`
                : "מעלה…"
              : fileId
                ? "החלפת הסרטון"
                : "העלאת סרטון"}
          </button>
        </>
      ) : fileId ? null : (
        <p className="text-sm text-text-secondary">עוד לא הועלה סרטון</p>
      )}
      {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
    </div>
  );
}
