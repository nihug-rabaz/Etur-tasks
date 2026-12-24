"use client";

import { CheckCircle2, Send } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { ApproverPicker } from "@/modules/dovrut/components/approver-picker";
import { DovrutCheckboxGroup } from "@/modules/dovrut/components/checkbox-group";
import {
  ChoiceButtons,
  ITEM_TYPE_OPTIONS,
  SOCIAL_KIND_OPTIONS,
} from "@/modules/dovrut/components/choice-buttons";
import { DEFAULT_APPROVAL_FLAGS } from "@/modules/dovrut/lib/approval-flows";
import { dovrutFetch } from "@/modules/dovrut/lib/dovrut-fetch";
import { fieldClass, panelClass } from "@/modules/dovrut/lib/ui";
import type { DovrutItemFormOptions } from "@/modules/dovrut/types";

const inputClass = `${fieldClass} !text-base`;

const EMPTY = {
  name: "",
  details: "",
  postText: "",
  mediaOutlet: "",
  interviewer: "",
  interviewees: "",
  wantedDate: "",
  projectId: "",
};

/** The form behind a link: someone outside the system sends in an item, without signing in. */
export function ItemIntakeForm({
  token,
  source,
  options,
}: {
  token: string;
  source: string;
  options: DovrutItemFormOptions;
}) {
  const [type, setType] = useState<"article_interview" | "social_media">("article_interview");
  const [socialKind, setSocialKind] = useState<"text" | "video">("text");
  const [item, setItem] = useState(EMPTY);
  const [audiences, setAudiences] = useState<string[]>([]);
  const [domains, setDomains] = useState<string[]>([]);
  const [approvers, setApprovers] = useState(DEFAULT_APPROVAL_FLAGS);
  // Kept when another item is sent.
  const [sender, setSender] = useState({ name: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentName, setSentName] = useState("");
  const isArticle = type === "article_interview";
  const set = (key: keyof typeof EMPTY) => (value: string) =>
    setItem((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await dovrutFetch(`/api/dovrut/public/item-form/${encodeURIComponent(token)}`, {
        method: "POST",
        body: JSON.stringify({
          type,
          name: item.name,
          details: item.details,
          wanted_date: item.wantedDate || undefined,
          project_id: item.projectId || undefined,
          audiences,
          domains,
          submitter_name: sender.name,
          submitter_phone: sender.phone,
          ...(isArticle
            ? {
                ...approvers,
                media_outlet: item.mediaOutlet,
                interviewer: item.interviewer,
                interviewees: item.interviewees
                  .split(/[,\n]/)
                  .map((value) => value.trim())
                  .filter(Boolean),
              }
            : {
                social_kind: socialKind,
                post_text: socialKind === "text" ? item.postText : undefined,
              }),
        }),
      });
      setSentName(item.name.trim());
      setItem(EMPTY);
      setAudiences([]);
      setDomains([]);
      setApprovers(DEFAULT_APPROVAL_FLAGS);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof TypeError ? "אין חיבור לרשת. נסו שוב." : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main
      className="min-h-screen bg-gradient-to-b from-sky-50 to-slate-100 px-4 py-6 text-right dark:from-slate-900 dark:to-black sm:py-10"
      dir="rtl"
    >
      <div className="mx-auto w-full max-w-lg space-y-4">
        <header className="overflow-hidden rounded-3xl bg-gradient-to-bl from-teal-700 via-cyan-800 to-slate-900 text-center text-white shadow-xl">
          <div className="px-5 pb-6 pt-7">
            <div className="flex items-center justify-center gap-3 sm:gap-5">
              <Emblem src="/emblem-rabbinate.png" alt="חיל הרבנות הצבאית" className="h-20 w-20" />
              <Emblem src="/emblem-omtz.png" alt="מדור אומ״ץ" className="h-32 w-32" />
              <Emblem src="/emblem-spokesperson.png" alt="דובר צה״ל" className="h-20 w-20" />
            </div>
            <h1 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl">
              {sentName ? "האייטם נשלח" : "אייטם חדש"}
            </h1>
            <p className="mt-1 text-2xl font-extrabold text-amber-200">הרבנות הצבאית</p>
            <p className="mt-3 inline-block rounded-full bg-white/15 px-4 py-1.5 text-sm font-extrabold">
              טופס עבור {source}
            </p>
          </div>
          <div className="h-1 bg-gradient-to-l from-amber-300 via-amber-500 to-amber-300" aria-hidden />
        </header>

        {sentName ? (
          <section role="status" className={`${panelClass} space-y-4 p-6 text-center`}>
            <CheckCircle2 size={52} aria-hidden className="mx-auto text-emerald-600" />
            <p className="break-words text-xl font-black text-text-primary">תודה, קיבלנו את ״{sentName}״</p>
            <p className="text-base text-text-secondary">הדוברות תעבור על הפרטים ותמשיך משם.</p>
            <button
              type="button"
              onClick={() => setSentName("")}
              className="w-full rounded-2xl bg-emerald-700 px-4 py-3.5 text-lg font-extrabold text-white transition hover:brightness-110"
            >
              שליחת אייטם נוסף
            </button>
          </section>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="space-y-4">
            <section className={`${panelClass} grid gap-4 p-5`}>
              <ChoiceButtons label="סוג האייטם" options={ITEM_TYPE_OPTIONS} value={type} onChange={setType} />
              {isArticle ? null : (
                <ChoiceButtons
                  label="מה מעלים?"
                  options={SOCIAL_KIND_OPTIONS}
                  value={socialKind}
                  onChange={setSocialKind}
                />
              )}
              <Field label="שם האייטם" required>
                <input
                  required
                  maxLength={200}
                  value={item.name}
                  onChange={(event) => set("name")(event.target.value)}
                  placeholder="כותרת קצרה"
                  className={inputClass}
                />
              </Field>
              <Field label="פרטים" required>
                <textarea
                  required
                  maxLength={10_000}
                  value={item.details}
                  onChange={(event) => set("details")(event.target.value)}
                  placeholder="על מה האייטם, מאיפה הוא הגיע ומה חשוב לדעת"
                  className={`${inputClass} min-h-36 resize-y`}
                />
              </Field>
              {isArticle ? (
                <>
                  <Field label="כלי תקשורת">
                    <input
                      maxLength={200}
                      value={item.mediaOutlet}
                      onChange={(event) => set("mediaOutlet")(event.target.value)}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="שם המראיין">
                    <input
                      maxLength={200}
                      value={item.interviewer}
                      onChange={(event) => set("interviewer")(event.target.value)}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="מרואיינים">
                    <input
                      maxLength={1000}
                      value={item.interviewees}
                      onChange={(event) => set("interviewees")(event.target.value)}
                      placeholder="כמה שמות? מפרידים בפסיק"
                      className={inputClass}
                    />
                  </Field>
                </>
              ) : socialKind === "text" ? (
                <Field label="טקסט הפוסט">
                  <textarea
                    maxLength={10_000}
                    value={item.postText}
                    onChange={(event) => set("postText")(event.target.value)}
                    placeholder="אם כבר יש נוסח מוכן"
                    className={`${inputClass} min-h-28 resize-y`}
                  />
                </Field>
              ) : null}
              <DovrutCheckboxGroup
                label="קהלי יעד"
                options={options.audiences}
                values={audiences}
                onChange={setAudiences}
              />
              <DovrutCheckboxGroup
                label="תחומים"
                options={options.domains}
                values={domains}
                onChange={setDomains}
              />
              {options.projects.length > 0 ? (
                <Field label="פרויקט">
                  <select
                    value={item.projectId}
                    onChange={(event) => set("projectId")(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">ללא פרויקט (אייטם עצמאי)</option>
                    {options.projects.map((project) => (
                      <option key={project.value} value={project.value}>
                        {project.label}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
              {isArticle ? <ApproverPicker value={approvers} onChange={setApprovers} /> : null}
              <Field label="מועד רצוי">
                <input
                  type="date"
                  value={item.wantedDate}
                  onChange={(event) => set("wantedDate")(event.target.value)}
                  className={inputClass}
                />
              </Field>
            </section>

            <section className={`${panelClass} grid gap-4 p-5`}>
              <h2 className="text-lg font-black text-text-primary">מי שולח?</h2>
              <Field label="שם" required>
                <input
                  required
                  maxLength={100}
                  autoComplete="name"
                  value={sender.name}
                  onChange={(event) => setSender({ ...sender, name: event.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="טלפון">
                <input
                  type="tel"
                  dir="ltr"
                  maxLength={30}
                  autoComplete="tel"
                  value={sender.phone}
                  onChange={(event) => setSender({ ...sender, phone: event.target.value })}
                  className={`${inputClass} text-right`}
                />
              </Field>
            </section>

            {error ? (
              <p
                role="alert"
                className="rounded-2xl bg-red-500/10 px-4 py-3 text-base font-bold text-red-700 dark:text-red-300"
              >
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 py-4 text-lg font-black text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
            >
              <Send size={20} aria-hidden />
              {busy ? "שולח…" : "שליחה לדוברות"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

function Emblem({ src, alt, className }: { src: string; alt: string; className: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={`shrink-0 rounded-full bg-white object-contain p-1.5 shadow-lg ring-4 ring-amber-300/80 ${className}`}
    />
  );
}

function Field({
  label,
  required = false,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-bold text-text-primary">
        {label}
        {required ? <span className="text-rose-600"> *</span> : null}
      </span>
      {children}
    </label>
  );
}
