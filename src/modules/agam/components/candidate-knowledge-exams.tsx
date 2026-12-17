"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Dumbbell,
  Loader2,
  Lock,
  PenLine,
  RotateCcw,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/modal";
import { CaseSectionHead, caseCardClass } from "@/modules/agam/components/case-file-kit";
import { agamFetch } from "@/modules/agam/lib/agam-fetch";
import { formatAgamDate } from "@/modules/agam/lib/date-format";
import { primaryButtonClass, secondaryButtonClass } from "@/modules/agam/lib/ui";
import type {
  CandidateExamAnswers,
  CandidateExamAttempt,
  CandidateExamBoardItem,
  CandidateExamResult,
} from "@/modules/agam/services/candidate-exam.service";
import type { CandidateExamKind, CandidateExamQuestion } from "@/modules/agam/lib/candidate-exams-catalog";

type ExamDetail = {
  id: string;
  title: string;
  category: string;
  blurb: string;
  kind: CandidateExamKind;
  questions: CandidateExamQuestion[];
};

type ReviewKey = Record<string, string[]>;

type ExamDetailResponse = {
  exam: ExamDetail;
  attempt: CandidateExamAttempt | null;
  review: ReviewKey | null;
  /** Practice exams only: check each answer as soon as it's given. */
  practiceKey?: ReviewKey | null;
};

function isAnswerCorrect(review: ReviewKey, questionId: string, answers: CandidateExamAnswers) {
  const expected = review[questionId] ?? [];
  const given = answers[questionId] ?? [];
  return given.length === expected.length && expected.every((id) => given.includes(id));
}

const HEBREW_LETTERS = ["א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט", "י"];

const pillClass = "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-2xs font-bold";

function ExamIcon({ examId, size }: { examId: string; size: number }) {
  return examId.startsWith("weapon") ? <Crosshair size={size} /> : <BookOpen size={size} />;
}

function StatusPill({ exam }: { exam: CandidateExamBoardItem }) {
  if (exam.locked) {
    return (
      <span className={`${pillClass} border-border-weak/70 text-text-muted`}>
        <Lock size={10} strokeWidth={2.5} />
        נעול
      </span>
    );
  }
  if (exam.status === "submitted") {
    return (
      <span className={`${pillClass} border-emerald-700/40 text-tone-success-ink dark:border-emerald-400/40`}>
        <Check size={10} strokeWidth={3} />
        הוגש
      </span>
    );
  }
  if (exam.status === "in_progress") {
    return (
      <span className={`${pillClass} border-amber-700/40 text-tone-warning-ink dark:border-amber-400/40`}>
        בתהליך
      </span>
    );
  }
  if (exam.kind === "scheduled") {
    return <span className={`${pillClass} border-text-primary/40 text-text-primary`}>פתוח עכשיו</span>;
  }
  return null;
}

function ExamGroupHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="border-b border-border-weak/50 pb-2.5">
      <h4 className="text-sm font-extrabold text-text-primary">{title}</h4>
      <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">{description}</p>
    </div>
  );
}

function scoreColor(score: number) {
  if (score >= 80) return "text-tone-success-ink";
  if (score >= 60) return "text-tone-warning-ink";
  return "text-tone-danger-ink";
}

function ScoreBanner({ result }: { result: CandidateExamResult }) {
  return (
    <div className="flex items-center gap-4 rounded-lg border border-border-weak/60 bg-surface-2/50 px-4 py-3.5">
      <div className={`flex shrink-0 flex-col items-center leading-none ${scoreColor(result.score)}`}>
        <span className="text-[34px] font-black tabular-nums">{result.score}</span>
        <span className="mt-1 text-2xs font-bold opacity-80">מתוך 100</span>
      </div>
      <div className="min-w-0 border-s border-border-weak/70 ps-4">
        <p className="text-sm font-extrabold text-text-primary">הציון שלכם</p>
        <p className="mt-0.5 text-sm font-semibold tabular-nums text-text-secondary">
          {result.correct} מתוך {result.total} תשובות נכונות
        </p>
      </div>
    </div>
  );
}

function ExamCard({ exam, onOpen }: { exam: CandidateExamBoardItem; onOpen: () => void }) {
  const official = exam.kind === "scheduled";
  const cta = official
    ? exam.status === "submitted"
      ? "צפייה בתשובות שהוגשו"
      : exam.status === "in_progress"
        ? "המשך מבחן"
        : "התחלת מבחן"
    : exam.status === "submitted"
      ? "צפייה בתשובות / תרגול חוזר"
      : exam.status === "in_progress"
        ? "המשך תרגול"
        : "התחלת תרגול";

  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={exam.locked}
      className={`group flex h-full flex-col rounded-lg border p-3.5 text-start transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary ${
        exam.locked
          ? "cursor-not-allowed border-border-weak/50 bg-surface-2/40"
          : "border-border-weak/70 bg-surface-1 hover:bg-surface-2/50"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={
            exam.locked
              ? "text-text-muted"
              : official
                ? "text-tone-accent-ink"
                : "text-tone-info-ink"
          }
        >
          {exam.locked ? <Lock size={17} /> : <ExamIcon examId={exam.id} size={17} />}
        </span>
        <span className="flex flex-wrap items-center justify-end gap-1">
          {official ? null : <span className={`${pillClass} border-border-weak/70 text-text-secondary`}>תרגול</span>}
          <StatusPill exam={exam} />
        </span>
      </div>

      <h5 className={`mt-2.5 text-sm font-extrabold leading-snug ${exam.locked ? "text-text-secondary" : "text-text-primary"}`}>
        {exam.title}
      </h5>
      <p className="mt-1 text-xs leading-relaxed text-text-secondary">{exam.blurb}</p>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs font-semibold text-text-muted">
        <span>{exam.questionCount} שאלות</span>
        <span>{exam.category}</span>
        {exam.status === "in_progress" && !exam.locked ? (
          <span className="text-tone-warning-ink">
            {exam.answeredCount}/{exam.questionCount} נענו
          </span>
        ) : null}
        {exam.status === "submitted" && exam.submittedAt ? <span>הוגש {formatAgamDate(exam.submittedAt)}</span> : null}
      </div>

      {exam.status === "submitted" && exam.result ? (
        <div className="mt-2.5 flex items-baseline gap-2 self-start border-t border-border-weak/50 pt-2.5">
          <span className={`text-lg font-black tabular-nums leading-none ${scoreColor(exam.result.score)}`}>
            {exam.result.score}
          </span>
          <span className="text-2xs font-semibold tabular-nums text-text-secondary">
            ציון · {exam.result.correct}/{exam.result.total} נכונות
          </span>
        </div>
      ) : null}

      <div className="mt-auto pt-3">
        {exam.locked ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary">
            <CalendarClock size={13} />
            {exam.opensOn ? `ייפתח ב־${formatAgamDate(exam.opensOn)}` : "מועד הפתיחה טרם נקבע"}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-text-primary underline-offset-4 group-hover:underline">
            <PenLine size={13} />
            {cta}
          </span>
        )}
      </div>
    </button>
  );
}

function answeredSet(answers: CandidateExamAnswers, questions: CandidateExamQuestion[]) {
  return new Set(
    questions.filter((question) => (answers[question.id]?.length ?? 0) > 0).map((q) => q.id),
  );
}

export function CandidateKnowledgeExams({
  initialExams,
}: {
  initialExams?: CandidateExamBoardItem[];
}) {
  const [exams, setExams] = useState<CandidateExamBoardItem[]>(initialExams ?? []);
  const [loadingList, setLoadingList] = useState(!initialExams);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ExamDetail | null>(null);
  const [answers, setAnswers] = useState<CandidateExamAnswers>({});
  const [readOnly, setReadOnly] = useState(false);
  const [index, setIndex] = useState(0);
  const [loadingExam, setLoadingExam] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [review, setReview] = useState<ReviewKey | null>(null);
  const [practiceKey, setPracticeKey] = useState<ReviewKey | null>(null);
  const [sectionOpen, setSectionOpen] = useState(false);

  const loadBoard = useCallback(async () => {
    setLoadingList(true);
    try {
      const data = await agamFetch<{ exams: CandidateExamBoardItem[] }>("/api/agam/me/exams");
      setExams(data.exams);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "טעינת המבחנים נכשלה");
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (initialExams) {
      setExams(initialExams);
      setLoadingList(false);
      return;
    }
    void loadBoard();
  }, [initialExams, loadBoard]);

  const openExam = async (examId: string) => {
    setActiveId(examId);
    setLoadingExam(true);
    setConfirmSubmit(false);
    setIndex(0);
    try {
      const data = await agamFetch<ExamDetailResponse>(`/api/agam/me/exams/${examId}`);
      setDetail(data.exam);
      const isSubmitted = data.attempt?.status === "submitted";
      setReadOnly(isSubmitted);
      setAnswers({ ...(data.attempt?.answers ?? {}) });
      setReview(data.review ?? null);
      setPracticeKey(data.practiceKey ?? null);
    } catch (error) {
      setActiveId(null);
      setDetail(null);
      toast.error(error instanceof Error ? error.message : "טעינת המבחן נכשלה");
    } finally {
      setLoadingExam(false);
    }
  };

  const closeExam = () => {
    setActiveId(null);
    setDetail(null);
    setAnswers({});
    setConfirmSubmit(false);
    setReadOnly(false);
    setReview(null);
    setPracticeKey(null);
  };

  const currentQuestion = detail?.questions[index] ?? null;
  /** The key to show for a question: after submission, or in practice once it's been answered. */
  const keyFor = (questionId: string): ReviewKey | null => {
    if (review) return review;
    if (!practiceKey) return null;
    const given = answers[questionId] ?? [];
    const expected = practiceKey[questionId] ?? [];
    return given.length > 0 && given.length >= expected.length ? practiceKey : null;
  };
  const currentKey = currentQuestion ? keyFor(currentQuestion.id) : null;
  const total = detail?.questions.length ?? 0;
  const doneIds = useMemo(
    () => (detail ? answeredSet(answers, detail.questions) : new Set<string>()),
    [answers, detail],
  );
  const progress = total > 0 ? Math.round((doneIds.size / total) * 100) : 0;

  const answersRef = useRef<CandidateExamAnswers>({});
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const autoAdvanceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quietSaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearAutoAdvance = useCallback(() => {
    if (autoAdvanceRef.current) {
      clearTimeout(autoAdvanceRef.current);
      autoAdvanceRef.current = null;
    }
  }, []);
  const clearQuietSave = useCallback(() => {
    if (quietSaveRef.current) {
      clearTimeout(quietSaveRef.current);
      quietSaveRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearAutoAdvance();
      clearQuietSave();
    };
  }, [clearAutoAdvance, clearQuietSave]);

  const scheduleQuietSave = () => {
    if (readOnly || !detail) return;
    clearQuietSave();
    quietSaveRef.current = setTimeout(() => {
      quietSaveRef.current = null;
      void persist("in_progress", { quiet: true, overrideAnswers: answersRef.current });
    }, 450);
  };

  const toggleOption = (question: CandidateExamQuestion, optionId: string) => {
    if (readOnly) return;
    // Practice: an answer that was already checked stays as given.
    if (practiceKey && keyFor(question.id)) return;
    clearAutoAdvance();
    if (question.multi) {
      setAnswers((prev) => {
        const current = prev[question.id] ?? [];
        const next = current.includes(optionId)
          ? current.filter((id) => id !== optionId)
          : [...current, optionId];
        const nextAnswers = { ...prev, [question.id]: next };
        answersRef.current = nextAnswers;
        return nextAnswers;
      });
      scheduleQuietSave();
      return;
    }
    const nextAnswers: CandidateExamAnswers = { ...answersRef.current, [question.id]: [optionId] };
    answersRef.current = nextAnswers;
    setAnswers(nextAnswers);
    scheduleQuietSave();
    // Practice shows the right answer right away — stay on the question so it can be read.
    if (index < total - 1 && !practiceKey) {
      const nextIndex = index + 1;
      autoAdvanceRef.current = setTimeout(() => {
        autoAdvanceRef.current = null;
        setIndex(nextIndex);
      }, 220);
    }
  };

  const persist = async (
    status: "in_progress" | "submitted",
    options?: {
      restart?: boolean;
      overrideAnswers?: CandidateExamAnswers;
      quiet?: boolean;
    },
  ) => {
    if (!detail) return;
    const restart = Boolean(options?.restart);
    const quiet = Boolean(options?.quiet);
    if (!quiet) clearQuietSave();
    setSaving(true);
    try {
      const payloadAnswers = options?.overrideAnswers ?? answersRef.current;
      const data = await agamFetch<{
        attempt: CandidateExamAttempt;
        exams: CandidateExamBoardItem[];
        review: ReviewKey | null;
      }>(`/api/agam/me/exams/${detail.id}`, {
        method: "POST",
        body: JSON.stringify({ answers: payloadAnswers, status, restart }),
      });
      setExams(data.exams);
      if (status === "submitted" || restart) {
        const next = data.attempt.answers ?? payloadAnswers;
        answersRef.current = next;
        setAnswers(next);
      }
      setReview(data.review ?? null);
      if (status === "submitted") {
        setReadOnly(true);
        setConfirmSubmit(false);
        if (data.review) setIndex(0);
        toast.success("המבחן הוגש בהצלחה");
      } else if (restart) {
        setReadOnly(false);
        toast.success("התחלתם תרגול חדש");
      } else if (!quiet) {
        toast.success("התשובות נשמרו");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "שמירה נכשלה");
    } finally {
      setSaving(false);
    }
  };

  const goToQuestion = (nextIndex: number) => {
    clearAutoAdvance();
    scheduleQuietSave();
    setIndex(nextIndex);
  };

  const officialExams = exams.filter((exam) => exam.kind === "scheduled");
  const practiceExams = exams.filter((exam) => exam.kind === "practice");
  const isPractice = detail?.kind === "practice";
  const activeResult = readOnly ? (exams.find((exam) => exam.id === activeId)?.result ?? null) : null;
  const isLast = total > 0 && index >= total - 1;
  const mistakeIndexes = useMemo(
    () =>
      review && detail
        ? detail.questions
            .map((question, questionIndex) => (isAnswerCorrect(review, question.id, answers) ? -1 : questionIndex))
            .filter((questionIndex) => questionIndex >= 0)
        : [],
    [review, detail, answers],
  );
  const nextMistake = mistakeIndexes.find((questionIndex) => questionIndex > index) ?? mistakeIndexes[0];

  const subtitle = detail
    ? `${isPractice ? "תרגול" : "מבחן רשמי"} · ${detail.category} · שאלה ${Math.min(index + 1, total)} מתוך ${total}`
    : undefined;

  return (
    <>
      <section className={caseCardClass} dir="rtl">
        <CaseSectionHead
          icon={BookOpen}
          title="מבחני ידע"
          tone="slate"
          iconTone="emerald"
          open={sectionOpen}
          onToggle={() => setSectionOpen((current) => !current)}
          action={
            <span className="rounded-md bg-surface-1/80 px-1.5 py-0.5 text-2xs font-bold tabular-nums text-text-muted">
              {exams.length}
            </span>
          }
        />
        {sectionOpen ? (
          <div className="space-y-5 px-3.5 py-4 sm:px-4">
            {loadingList ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-text-muted">
                <Loader2 size={16} className="animate-spin" />
                טוען מבחנים…
              </div>
            ) : (
              <>
                {officialExams.length > 0 ? (
                  <div>
                    <ExamGroupHeader
                      title="מבחנים רשמיים"
                      description="נפתחים במועד שנקבע למחזור שלכם. ניתן להגיש כל מבחן פעם אחת בלבד."
                    />
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {officialExams.map((exam) => (
                        <ExamCard key={exam.id} exam={exam} onOpen={() => void openExam(exam.id)} />
                      ))}
                    </div>
                  </div>
                ) : null}

                {practiceExams.length > 0 ? (
                  <div>
                    <ExamGroupHeader
                      title="מבחני תרגול"
                      description="להכנה עצמית לקראת המבחנים הרשמיים. פתוחים תמיד, ואפשר לחזור עליהם כמה פעמים שתרצו."
                    />
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {practiceExams.map((exam) => (
                        <ExamCard key={exam.id} exam={exam} onOpen={() => void openExam(exam.id)} />
                      ))}
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>
        ) : null}
      </section>

      <Modal
        open={Boolean(activeId)}
        onClose={closeExam}
        title={detail?.title ?? "מבחן"}
        subtitle={subtitle}
        size="lg"
        footer={
          detail && !loadingExam ? (
            confirmSubmit ? (
              <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" dir="rtl">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-text-primary">
                    {isPractice ? "להגיש את התרגול?" : "להגיש את המבחן הרשמי?"}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
                    נענו {doneIds.size} מתוך {total} שאלות.
                    {doneIds.size < total ? " יש שאלות שטרם נענו — אפשר עדיין להגיש." : " כל השאלות נענו."}
                    {isPractice
                      ? " אחרי ההגשה תראו את הציון, את הטעויות ואת התשובות הנכונות."
                      : " לאחר ההגשה לא ניתן לשנות תשובות או להגיש שוב."}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    className={secondaryButtonClass}
                    disabled={saving}
                    onClick={() => setConfirmSubmit(false)}
                  >
                    ביטול
                  </button>
                  <button
                    type="button"
                    className={primaryButtonClass}
                    disabled={saving}
                    onClick={() => void persist("submitted", {})}
                  >
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                    אישור הגשה
                  </button>
                </div>
              </div>
            ) : (
            <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between" dir="rtl">
              <div className="flex gap-2">
                <button
                  type="button"
                  className={secondaryButtonClass}
                  disabled={index <= 0 || saving}
                  onClick={() => goToQuestion(Math.max(0, index - 1))}
                >
                  <ChevronRight size={16} />
                  הקודם
                </button>
                {isLast && !readOnly ? (
                  <button
                    type="button"
                    className={primaryButtonClass}
                    disabled={saving}
                    onClick={() => {
                      void persist("in_progress", { quiet: true });
                      setConfirmSubmit(true);
                    }}
                  >
                    <Send size={14} />
                    סיום והגשה
                  </button>
                ) : (
                  <button
                    type="button"
                    className={secondaryButtonClass}
                    disabled={isLast || saving}
                    onClick={() => goToQuestion(Math.min(total - 1, index + 1))}
                  >
                    הבא
                    <ChevronLeft size={16} />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {readOnly && !isPractice ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/40 px-3 py-2 text-xs font-bold text-tone-success-ink dark:border-emerald-400/40">
                    <Check size={14} strokeWidth={3} />
                    המבחן הוגש
                  </span>
                ) : readOnly ? (
                  <>
                    {nextMistake !== undefined ? (
                      <button
                        type="button"
                        className={`${secondaryButtonClass} text-tone-danger-ink`}
                        onClick={() => setIndex(nextMistake)}
                      >
                        <X size={14} strokeWidth={2.75} />
                        לטעות הבאה
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className={secondaryButtonClass}
                      disabled={saving}
                      onClick={() => {
                        setIndex(0);
                        setConfirmSubmit(false);
                        void persist("in_progress", { restart: true, overrideAnswers: {} });
                      }}
                    >
                      {saving ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />}
                      תרגול חוזר
                    </button>
                  </>
                ) : isLast ? null : (
                  <>
                    <button
                      type="button"
                      className={secondaryButtonClass}
                      disabled={saving}
                      onClick={() => void persist("in_progress")}
                    >
                      {saving ? <Loader2 size={14} className="animate-spin" /> : null}
                      שמירה
                    </button>
                    <button
                      type="button"
                      className={primaryButtonClass}
                      disabled={saving}
                      onClick={() => setConfirmSubmit(true)}
                    >
                      <Send size={14} />
                      {isPractice ? "הגשת תרגול" : "הגשת מבחן"}
                    </button>
                  </>
                )}
              </div>
            </div>
            )
          ) : null
        }
      >
        <div className="space-y-4" dir="rtl">
          {loadingExam || !detail || !currentQuestion ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-text-muted">
              <Loader2 size={16} className="animate-spin" />
              טוען שאלות…
            </div>
          ) : (
            <>
              {activeResult ? <ScoreBanner result={activeResult} /> : null}
              <div className="flex items-start gap-2.5 rounded-lg border border-border-weak/60 bg-surface-2/50 px-3.5 py-3">
                <span className="mt-0.5 shrink-0 text-text-secondary">
                  {isPractice ? <Dumbbell size={16} /> : <ShieldCheck size={16} />}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-text-primary">
                    {isPractice ? "מבחן תרגול" : "מבחן רשמי"}
                  </p>
                  <p className="text-xs leading-relaxed text-text-secondary">
                    {isPractice
                      ? review
                        ? "השאלות המסומנות באדום הן טעויות — התשובה הנכונה מסומנת בירוק."
                        : "להכנה עצמית. אחרי כל שאלה תראו מיד אם צדקתם ומה התשובה הנכונה; בסוף — ציון, ואפשר לתרגל שוב."
                      : "התשובות נשמרות אוטומטית במעבר בין שאלות. ניתן להגיש פעם אחת בלבד."}
                  </p>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-2 text-2xs font-bold text-text-muted">
                  <span>
                    {doneIds.size} מתוך {total} נענו
                  </span>
                  <span className="tabular-nums">{progress}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <div
                    className="h-full rounded-full bg-text-primary/80 transition-[width] duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {detail.questions.map((question, questionIndex) => {
                    const answered = doneIds.has(question.id);
                    const active = questionIndex === index;
                    const questionKey = keyFor(question.id);
                    const correct = questionKey ? isAnswerCorrect(questionKey, question.id, answers) : null;
                    const tone =
                      correct === null
                        ? active
                          ? "bg-text-primary text-surface-1"
                          : answered
                            ? "bg-surface-2 text-text-primary ring-1 ring-text-primary/25"
                            : "bg-surface-2 text-text-muted hover:bg-surface-2/90"
                        : correct
                          ? active
                            ? "bg-tone-success text-white"
                            : "bg-tone-success/15 text-tone-success-ink"
                          : active
                            ? "bg-tone-danger text-white"
                            : "bg-tone-danger/15 text-tone-danger-ink";
                    return (
                      <button
                        key={question.id}
                        type="button"
                        onClick={() => goToQuestion(questionIndex)}
                        className={`inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-2xs font-extrabold tabular-nums transition ${tone}`}
                        aria-label={`שאלה ${questionIndex + 1}`}
                      >
                        {questionIndex + 1}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-border-weak/60 bg-surface-2/40 px-4 py-4">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-border-weak/70 px-2 py-0.5 text-2xs font-bold text-text-muted">
                    שאלה {index + 1}
                  </span>
                  {currentQuestion.multi ? (
                    <span className="rounded-md border border-border-weak/70 px-2 py-0.5 text-2xs font-bold text-text-primary">
                      בחירה מרובה
                    </span>
                  ) : (
                    <span className="rounded-md border border-border-weak/70 px-2 py-0.5 text-2xs font-bold text-text-muted">
                      בחירה אחת
                    </span>
                  )}
                  {currentKey ? (
                    isAnswerCorrect(currentKey, currentQuestion.id, answers) ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-700/40 px-2 py-0.5 text-2xs font-bold text-tone-success-ink dark:border-emerald-400/40">
                        <Check size={11} strokeWidth={3} />
                        ענית נכון
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md border border-rose-700/40 px-2 py-0.5 text-2xs font-bold text-tone-danger-ink dark:border-rose-400/40">
                        <X size={11} strokeWidth={3} />
                        {(answers[currentQuestion.id]?.length ?? 0) > 0 ? "טעות" : "לא נענתה"}
                      </span>
                    )
                  ) : readOnly ? (
                    <span className="rounded-md border border-border-weak/70 px-2 py-0.5 text-2xs font-bold text-text-muted">
                      לתצוגה בלבד
                    </span>
                  ) : null}
                </div>
                <p className="whitespace-pre-line text-base font-extrabold leading-relaxed text-text-primary">
                  {currentQuestion.prompt}
                </p>
              </div>

              <ul className="space-y-2">
                {currentQuestion.options.map((option, optionIndex) => {
                  const selected = (answers[currentQuestion.id] ?? []).includes(option.id);
                  const letter = HEBREW_LETTERS[optionIndex] ?? String(optionIndex + 1);
                  const isKey = currentKey ? (currentKey[currentQuestion.id] ?? []).includes(option.id) : false;
                  const wrongPick = Boolean(currentKey) && selected && !isKey;
                  const rowTone = currentKey
                    ? isKey
                      ? "bg-tone-success/10 ring-1 ring-tone-success/40"
                      : wrongPick
                        ? "bg-tone-danger/10 ring-1 ring-tone-danger/40"
                        : "bg-surface-2/40 opacity-80"
                    : selected
                      ? "bg-surface-2 ring-1 ring-text-primary/50"
                      : "bg-surface-2/40 hover:bg-surface-2";
                  const badgeTone = currentKey
                    ? isKey
                      ? "bg-tone-success text-white"
                      : wrongPick
                        ? "bg-tone-danger text-white"
                        : "bg-surface-1 text-text-muted"
                    : selected
                      ? "bg-text-primary text-surface-1"
                      : "bg-surface-1 text-text-muted ring-1 ring-border-weak/70";
                  return (
                    <li key={option.id}>
                      <button
                        type="button"
                        disabled={readOnly || Boolean(practiceKey && currentKey)}
                        onClick={() => toggleOption(currentQuestion, option.id)}
                        className={`flex w-full items-start gap-3 rounded-lg px-3.5 py-3 text-start transition ${rowTone} ${
                          readOnly ? "cursor-default" : ""
                        }`}
                      >
                        <span
                          className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-extrabold ${badgeTone}`}
                        >
                          {wrongPick ? (
                            <X size={14} strokeWidth={3} />
                          ) : (currentKey ? isKey : selected) ? (
                            <Check size={14} strokeWidth={3} />
                          ) : (
                            letter
                          )}
                        </span>
                        <span className="min-w-0 flex-1 pt-0.5">
                          <span className="block whitespace-pre-line text-sm font-bold leading-relaxed text-text-primary">
                            {option.label}
                          </span>
                          {currentKey && (isKey || wrongPick) ? (
                            <span
                              className={`mt-1 block text-2xs font-extrabold ${
                                isKey ? "text-tone-success-ink" : "text-tone-danger-ink"
                              }`}
                            >
                              {isKey ? (selected ? "התשובה הנכונה · בחרת בה" : "התשובה הנכונה") : "הבחירה שלך"}
                            </span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
