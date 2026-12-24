"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { dovrutFetch } from "@/modules/dovrut/lib/dovrut-fetch";
import { useDovrutPermissions } from "@/modules/dovrut/lib/use-dovrut-permissions";
import { domainLabel } from "@/modules/dovrut/lib/item-messages";
import { useMessageGroups } from "@/modules/dovrut/lib/use-message-groups";
import {
  fieldClass,
  primaryButtonClass,
  secondaryButtonClass,
  softButtonClass,
} from "@/modules/dovrut/lib/ui";
import type {
  DovrutAudienceMessage,
  DovrutMessageGroup,
  DovrutMessageGroupKind,
} from "@/modules/dovrut/types";

const SECTIONS: Array<{
  kind: DovrutMessageGroupKind;
  title: string;
  addLabel: string;
  nameLabel: string;
}> = [
  { kind: "audience", title: "קהלי יעד", addLabel: "הוסף קהל יעד", nameLabel: "שם קהל היעד" },
  { kind: "domain", title: "תחומים", addLabel: "הוסף תחום", nameLabel: "שם התחום" },
];

export function DovrutAudiencesPage() {
  const { groups, messages, error, reload } = useMessageGroups();
  const { canEdit } = useDovrutPermissions();
  const [adding, setAdding] = useState<DovrutMessageGroupKind | null>(null);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-16 px-3 py-4 sm:px-6 sm:py-6">
      <div>
        <h1 className="text-2xl font-extrabold text-text-primary">מסרים</h1>
        <p className="mt-1 text-sm text-text-secondary">
          המסרים נכנסים לבד לתדרוך של כל אייטם, לפי הקהלים והתחומים שסומנו בו
        </p>
        {error ? <p className="mt-2 text-sm font-semibold text-rose-600">{error}</p> : null}
      </div>
      {SECTIONS.map((section) => (
        <section key={section.kind} aria-label={section.title} className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold text-text-primary">{section.title}</h2>
            {canEdit ? (
              <button
                type="button"
                onClick={() => setAdding(section.kind)}
                className={primaryButtonClass}
              >
                <Plus size={18} aria-hidden />
                {section.addLabel}
              </button>
            ) : null}
          </div>
          {adding === section.kind ? (
            <div className="rounded-3xl bg-surface-1 p-4 shadow-[var(--shadow-soft)]">
              <MessagesEditor
                nameLabel={section.nameLabel}
                initial={[]}
                onCancel={() => setAdding(null)}
                onSave={async (rows, label) => {
                  await dovrutFetch("/api/dovrut/audiences", {
                    method: "POST",
                    body: JSON.stringify({ kind: section.kind, label, messages: rows }),
                  });
                  setAdding(null);
                  await reload();
                }}
              />
            </div>
          ) : null}
          <div className="grid items-start gap-3 sm:grid-cols-2">
            {groups
              .filter((group) => group.kind === section.kind)
              .map((group) => (
                <GroupCard
                  key={group.id}
                  group={group}
                  canEdit={canEdit}
                  messages={messages.filter((row) =>
                    group.kind === "audience"
                      ? row.audience === group.key
                      : row.audience === null && row.domain === group.key,
                  )}
                  onChanged={reload}
                />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function GroupCard({
  group,
  messages,
  canEdit,
  onChanged,
}: {
  group: DovrutMessageGroup;
  messages: DovrutAudienceMessage[];
  canEdit: boolean;
  onChanged: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");

  const remove = async () => {
    if (!window.confirm(`להסיר את ״${group.label}״ מהרשימה?`)) return;
    try {
      await dovrutFetch(`/api/dovrut/audiences/${group.id}`, { method: "DELETE" });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ההסרה נכשלה");
    }
  };

  return (
    <article className="min-w-0 rounded-3xl bg-surface-1 p-4 shadow-[var(--shadow-soft)]">
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 break-words text-lg font-extrabold text-text-primary">
          {group.label}
        </h3>
        <div className={canEdit ? "flex shrink-0 gap-1" : "hidden"}>
          <button
            type="button"
            aria-label={`עריכת המסרים של ${group.label}`}
            onClick={() => setEditing((value) => !value)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-text-secondary hover:bg-surface-2 hover:text-accent-primary"
          >
            <Pencil size={17} />
          </button>
          <button
            type="button"
            aria-label={`הסרת ${group.label}`}
            onClick={() => void remove()}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-text-secondary hover:bg-rose-500/10 hover:text-rose-700"
          >
            <Trash2 size={17} />
          </button>
        </div>
      </div>
      {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
      {editing ? (
        <div className="mt-3">
          <MessagesEditor
            initial={messages.map((row) => ({
              id: row.id,
              body: row.title && row.body ? `${row.title}\n${row.body}` : row.body || row.title,
            }))}
            onCancel={() => setEditing(false)}
            onSave={async (rows) => {
              await dovrutFetch(`/api/dovrut/audiences/${group.id}`, {
                method: "PUT",
                body: JSON.stringify({
                  messages: rows,
                  knownIds: messages.map((row) => row.id),
                }),
              });
              setEditing(false);
              await onChanged();
            }}
          />
        </div>
      ) : messages.length > 0 ? (
        <ol className="mt-2 list-decimal space-y-2 ps-5 text-sm leading-relaxed text-text-primary marker:font-extrabold marker:text-accent-primary">
          {messages.map((row) => (
            <li key={row.id} className="whitespace-pre-wrap break-words ps-1">
              {row.title ? <strong>{row.title}. </strong> : null}
              {row.body}
              {row.audience && row.domain ? (
                <span className="text-xs text-text-muted"> (רק בתחום {domainLabel(row.domain)})</span>
              ) : null}
            </li>
          ))}
        </ol>
      ) : !canEdit ? (
        <p className="mt-2 text-sm text-text-muted">אין עדיין מסרים</p>
      ) : (
        <button type="button" onClick={() => setEditing(true)} className="mt-2 text-sm font-bold text-accent-primary">
          אין עדיין מסרים. להוספה
        </button>
      )}
    </article>
  );
}

type DraftMessage = { id?: string; body: string };

function MessagesEditor({
  nameLabel,
  initial,
  onSave,
  onCancel,
}: {
  /** Given only when a new group is created. */
  nameLabel?: string;
  initial: DraftMessage[];
  onSave: (messages: DraftMessage[], name: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [rows, setRows] = useState<DraftMessage[]>(initial.length > 0 ? initial : [{ body: "" }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await onSave(
        rows.filter((row) => row.body.trim()),
        name.trim(),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "השמירה נכשלה");
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      {nameLabel ? (
        <input
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-label={nameLabel}
          placeholder={nameLabel}
          maxLength={60}
          className={fieldClass}
        />
      ) : null}
      {rows.map((row, index) => (
        <div key={row.id ?? `new-${index}`} className="flex items-start gap-2">
          <span className="mt-2.5 w-5 shrink-0 text-center text-sm font-extrabold text-accent-primary">
            {index + 1}
          </span>
          <textarea
            value={row.body}
            onChange={(event) =>
              setRows((current) =>
                current.map((item, at) =>
                  at === index ? { ...item, body: event.target.value } : item,
                ),
              )
            }
            aria-label={`מסר ${index + 1}`}
            placeholder="המסר"
            className={`${fieldClass} min-h-20 resize-y`}
          />
        </div>
      ))}
      <button
        type="button"
        onClick={() => setRows((current) => [...current, { body: "" }])}
        className={softButtonClass}
      >
        <Plus size={16} aria-hidden />
        מסר נוסף
      </button>
      {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={saving || Boolean(nameLabel && !name.trim())}
          onClick={() => void save()}
          className={primaryButtonClass}
        >
          {saving ? "שומר…" : "שמור"}
        </button>
        <button type="button" disabled={saving} onClick={onCancel} className={secondaryButtonClass}>
          ביטול
        </button>
      </div>
      {nameLabel ? null : (
        <p className="text-xs text-text-muted">מסר שנשאר ריק יימחק בשמירה.</p>
      )}
    </div>
  );
}
