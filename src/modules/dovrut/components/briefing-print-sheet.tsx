"use client";

import type { Ref } from "react";
import type { DovrutAudienceMessage, DovrutConcept } from "@/modules/dovrut/types";

export type BriefingSection = {
  kind: "audience" | "domain";
  title: string;
  messages: DovrutAudienceMessage[];
};

/**
 * The briefing: messages of the audiences, then of the domains. It is sent to the interviewees
 * themselves, so it does not carry their background cards.
 */
export function BriefingPrintSheet({
  concept,
  notes,
  interviewees,
  sections,
  variant = "print",
  ref,
}: {
  concept: DovrutConcept;
  notes: string;
  interviewees: string[];
  sections: BriefingSection[];
  /** print = hidden until window.print; screen = shown in the modal, and the source of the PDF */
  variant?: "print" | "screen";
  ref?: Ref<HTMLElement>;
}) {
  const groups = [
    { kind: "audience" as const, heading: "מסרים לקהלי היעד" },
    { kind: "domain" as const, heading: "מסרים בתחומים" },
  ];
  return (
    <section
      ref={ref}
      className={variant === "screen" ? "briefing-print briefing-print--screen" : "briefing-print"}
      dir="rtl"
    >
      <header className="briefing-print__hero">
        <div className="briefing-print__hero-top">
          <div>
            <p className="briefing-print__eyebrow">דוברות הרבנות הצבאית · דף תדרוך</p>
            <h1 className="briefing-print__title">{concept.name}</h1>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mador-omtz.png" alt="" className="briefing-print__brand-logo" />
        </div>
        <div className="briefing-print__meta">
          {concept.media_outlet ? (
            <span className="briefing-print__chip briefing-print__chip--amber">
              מערכת: {concept.media_outlet}
            </span>
          ) : null}
          {concept.interviewer ? (
            <span className="briefing-print__chip briefing-print__chip--navy">
              מראיין: {concept.interviewer}
            </span>
          ) : null}
          {interviewees.length > 0 ? (
            <span className="briefing-print__chip briefing-print__chip--teal">
              מרואיינים: {interviewees.join(", ")}
            </span>
          ) : null}
        </div>
      </header>

      {concept.details?.trim() ? (
        <section className="briefing-print__card briefing-print__card--details">
          <h2 className="briefing-print__h2">על האייטם</h2>
          <p className="briefing-print__body">{concept.details}</p>
        </section>
      ) : null}

      {groups.map(({ kind, heading }) => {
        const own = sections.filter((section) => section.kind === kind);
        if (own.length === 0) return null;
        return (
          <section key={kind} className="briefing-print__block">
            <h2 className="briefing-print__section-title">{heading}</h2>
            <div className="briefing-print__stack">
              {own.map((section) => (
                <article
                  key={section.title}
                  className={kind === "audience" ? "briefing-print__message" : "briefing-print__person"}
                >
                  <h3 className="briefing-print__message-title">{section.title}</h3>
                  <ol className="briefing-print__list">
                    {section.messages.map((row) => (
                      <li key={row.id}>
                        {row.title ? <strong>{row.title}</strong> : null}
                        {row.title && row.body ? <br /> : null}
                        {row.body}
                      </li>
                    ))}
                  </ol>
                </article>
              ))}
            </div>
          </section>
        );
      })}

      {sections.length === 0 ? (
        <p className="briefing-print__muted">
          אין עדיין מסרים לקהלים ולתחומים של האייטם. מוסיפים אותם במסך ״מסרים״.
        </p>
      ) : null}

      {notes.trim() ? (
        <section className="briefing-print__card briefing-print__card--notes">
          <h2 className="briefing-print__h2">דגשים</h2>
          <p className="briefing-print__body">{notes}</p>
        </section>
      ) : null}
    </section>
  );
}
