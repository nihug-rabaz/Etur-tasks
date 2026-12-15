"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, BellRing, Check, Loader2, Share, Smartphone } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { OneSignalWebClient } from "@/lib/onesignal/onesignal-web-client";
import { primaryButtonClass, secondaryButtonClass } from "@/modules/agam/lib/ui";

const SNOOZE_KEY = "agam-push-prompt-snooze-until";
const SNOOZE_MS = 2 * 24 * 60 * 60 * 1000;

type PromptMode = "ask" | "install" | "blocked" | "failed" | "done";

type PushStatus = { configured: boolean; sendReady: boolean; pushReady: boolean; userId: string };

const BENEFITS = [
  "תזכורות להעלאת מסמכים לתיק — חוו״ד 870 וסכמ״ר",
  "שאלון הראיון האישי לפני יום המיונים",
  "הנחיות, חומרי הכנה ומצגות ליום המכין",
  "רשימת המסמכים לבה״ד 1 אחרי סמ״ח",
];

function detectEnvironment() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const denied = typeof Notification !== "undefined" && Notification.permission === "denied";
  return { ios, standalone, denied, android: /Android/.test(ua) };
}

function Steps({ items }: { items: string[] }) {
  return (
    <ol className="space-y-2.5">
      {items.map((text, index) => (
        <li key={text} className="flex items-start gap-3 text-sm leading-relaxed text-text-secondary">
          <span className="mt-0.5 w-5 shrink-0 text-center text-xs font-extrabold text-text-primary">{index + 1}.</span>
          <span>{text}</span>
        </li>
      ))}
    </ol>
  );
}

/** Asks a signed-in candidate to allow browser notifications; stays quiet once they are subscribed. */
export function CandidateNotificationsPrompt() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<PromptMode>("ask");
  const [busy, setBusy] = useState(false);
  const [userId, setUserId] = useState<string | undefined>();

  useEffect(() => {
    let alive = true;
    const snoozedUntil = Number(window.localStorage.getItem(SNOOZE_KEY) ?? 0);
    if (snoozedUntil > Date.now()) return;

    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/notifications/status", { cache: "no-store" });
        if (!response.ok || !alive) return;
        const status = (await response.json()) as PushStatus;
        if (!status.configured || !status.sendReady || status.pushReady || !alive) return;
        setUserId(status.userId);
        const env = detectEnvironment();
        setMode(env.ios && !env.standalone ? "install" : env.denied ? "blocked" : "ask");
        setOpen(true);
      } catch {
        /* the prompt is optional */
      }
    }, 1200);

    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, []);

  const snooze = useCallback(() => {
    window.localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS));
    setOpen(false);
  }, []);

  const enable = async () => {
    setBusy(true);
    try {
      const enabled = await OneSignalWebClient.requestOptIn(userId);
      if (enabled) {
        setMode("done");
        window.setTimeout(() => setOpen(false), 2200);
        return;
      }
      setMode(detectEnvironment().denied ? "blocked" : "failed");
    } finally {
      setBusy(false);
    }
  };

  const env = open && typeof window !== "undefined" ? detectEnvironment() : null;

  const footer =
    mode === "ask" ? (
      <>
        <button type="button" className={secondaryButtonClass} onClick={snooze}>
          אחר כך
        </button>
        <button type="button" className={primaryButtonClass} disabled={busy} onClick={() => void enable()}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <BellRing size={16} />}
          הפעלת התראות
        </button>
      </>
    ) : mode === "done" ? null : (
      <>
        <button type="button" className={secondaryButtonClass} onClick={snooze}>
          סגירה
        </button>
        {mode !== "install" ? (
          <button type="button" className={primaryButtonClass} disabled={busy} onClick={() => void enable()}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <BellRing size={16} />}
            נסו שוב
          </button>
        ) : null}
      </>
    );

  return (
    <Modal
      open={open}
      onClose={snooze}
      size="md"
      title={mode === "done" ? "ההתראות הופעלו" : "הפעלת התראות מהאתר"}
      subtitle="קורס קציני דת"
      icon={
        mode === "done" ? (
          <Check size={22} className="shrink-0 text-tone-success-ink" />
        ) : (
          <Bell size={22} className="shrink-0 text-tone-info-ink" />
        )
      }
      footer={footer}
    >
      {mode === "done" ? (
        <p className="py-4 text-center text-sm font-semibold leading-relaxed text-text-secondary">
          מעכשיו תקבלו כאן את התזכורות וההנחיות בזמן, גם כשהאתר סגור.
        </p>
      ) : (
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-text-secondary">
            כדי לא לפספס מסמך, שאלון או הנחיה בדרך לקורס, אשרו קבלת התראות מהאתר. ההודעות מגיעות ישירות למכשיר הזה.
          </p>
          <ul className="space-y-2">
            {BENEFITS.map((text) => (
              <li key={text} className="flex items-start gap-2.5 text-sm font-semibold text-text-primary">
                <Check size={16} className="mt-0.5 shrink-0 text-tone-success-ink" />
                {text}
              </li>
            ))}
          </ul>

          {mode === "install" ? (
            <div className="space-y-3 rounded-xl bg-surface-2 p-4">
              <p className="flex items-center gap-2 text-sm font-extrabold text-text-primary">
                <Smartphone size={16} className="text-tone-info-ink" />
                באייפון צריך קודם להוסיף את האתר למסך הבית
              </p>
              <Steps
                items={[
                  "ב־Safari לחצו על כפתור השיתוף (הריבוע עם החץ למעלה) בתחתית המסך.",
                  "בחרו ״הוספה למסך הבית״ ואשרו.",
                  "פתחו את האתר מהאייקון החדש במסך הבית והיכנסו שוב — ההודעה תופיע ותוכלו לאשר.",
                ]}
              />
              <p className="flex items-center gap-1.5 text-xs text-text-muted">
                <Share size={13} /> רק כך אייפון מאפשר לאתרים לשלוח התראות.
              </p>
            </div>
          ) : null}

          {mode === "blocked" || mode === "failed" ? (
            <div className="space-y-3 rounded-xl bg-surface-2 p-4">
              <p className="text-sm font-extrabold text-text-primary">
                {mode === "blocked" ? "ההתראות חסומות בדפדפן" : "לא הצלחנו להפעיל התראות"}
              </p>
              <Steps
                items={
                  env?.android
                    ? [
                        "לחצו על סמל המנעול (או ⋮) ליד כתובת האתר.",
                        "היכנסו ל״הרשאות״ ← ״התראות״ ובחרו ״אפשר״.",
                        "חזרו לכאן ולחצו ״נסו שוב״.",
                      ]
                    : [
                        "לחצו על סמל המנעול שלצד כתובת האתר בשורת הכתובת.",
                        "מצאו את ״התראות״ ושנו ל״אפשר״.",
                        "רעננו את העמוד או לחצו ״נסו שוב״.",
                      ]
                }
              />
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
