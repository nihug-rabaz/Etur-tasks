import { OneSignalService } from "@/services/onesignal.service";
import { BaseService } from "@/services/base.service";
import { toHebrewSubtopicLabel } from "@/lib/ui/labels";
import { AppUrls } from "@/lib/urls/app-urls";
import { formatScheduleTime } from "@/lib/dates/schedule-range";
import { ModuleRoleService } from "@/shared/services/module-role.service";
import { isMalshabimCandidateApprover } from "@/modules/malshabim/lib/approvers";
import type { NotificationImageService } from "@/services/notification-image.service";

/** Runs `worker` over `items` with at most `limit` in flight (limit 1 = sequential). */
async function forEachWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0;
  const lanes = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (next < items.length) {
      const item = items[next];
      next += 1;
      await worker(item);
    }
  });
  await Promise.all(lanes);
}

/** Chat-message fan-out: per-recipient push / email calls in flight at once. */
const TASK_MESSAGE_CONCURRENCY = 5;

interface TaskNotificationInput {
  taskId: string;
  title: string;
  subtopic: string;
  dueDate: string | null;
  assigneeIds: string[];
  creatorId?: string;
}

interface ScheduleNotificationInput {
  eventId: string;
  title: string;
  subtopic: string;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  location: string | null;
  participantIds: string[];
  creatorId?: string;
}

interface DailyDigestItem {
  id: string;
  title: string;
  subtopic: string | null;
  timeLabel: string;
  kind: "task" | "schedule";
}

interface DailyDigestInput {
  userId: string;
  userName: string;
  dayKey: string;
  items: DailyDigestItem[];
}

interface PendingUserInput {
  userId: string;
  name: string;
  email: string | null;
}

export class NotificationService extends BaseService {
  private push = new OneSignalService();
  private imagesPromise: Promise<NotificationImageService> | null = null;

  private async images(): Promise<NotificationImageService> {
    if (!this.imagesPromise) {
      this.imagesPromise = import("@/services/notification-image.service").then(
        (mod) => new mod.NotificationImageService(),
      );
    }
    return this.imagesPromise;
  }

  public async notifyTaskOpened(input: TaskNotificationInput): Promise<number> {
    if (!this.push.isReady()) return 0;
    const recipientIds = await this.withAdminRecipients(input.assigneeIds);
    const text =
      "נפתחה משימה חדשה\n" +
      `משימה: ${input.title}\n` +
      `תת-נושא: ${toHebrewSubtopicLabel(input.subtopic)}\n` +
      `תאריך גמר ביצוע: ${this.formatDate(input.dueDate)}` +
      this.taskLinkSuffix(input.taskId);
    const url = AppUrls.taskDetail(input.taskId);
    const sent = await this.sendToUsers(
      recipientIds,
      text,
      url,
      (userId) => `task-opened:${input.taskId}:${userId}`,
    );
    await this.emailUsers(recipientIds, {
      subject: `משימה חדשה — ${input.title}`,
      bodyHtml: this.taskEmailHtml({
        heading: "נפתחה משימה חדשה",
        title: input.title,
        subtopic: input.subtopic,
        dueDate: input.dueDate,
        url,
      }),
    });
    return sent;
  }

  public async notifyTaskMessage(input: {
    taskId: string;
    title: string;
    body: string;
    authorId: string;
    authorName: string;
    recipientIds: string[];
  }): Promise<number> {
    if (!this.push.isReady()) return 0;
    const recipients = input.recipientIds.filter((id) => id && id !== input.authorId);
    if (recipients.length === 0) return 0;
    const url = AppUrls.taskDetail(input.taskId);
    const text =
      "הודעה חדשה במשימה\n" +
      `משימה: ${input.title}\n` +
      `מאת: ${input.authorName}\n` +
      `הודעה: ${input.body.trim()}` +
      this.taskLinkSuffix(input.taskId);
    const sent = await this.sendToUsers(
      recipients,
      text,
      url,
      (userId) =>
        `task-message:${input.taskId}:${userId}:${Date.now()}`,
      undefined,
      TASK_MESSAGE_CONCURRENCY,
    );
    const safeBody = input.body
      .trim()
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\n/g, "<br/>");
    await this.emailUsers(recipients, {
      subject: `הודעה במשימה — ${input.title}`,
      bodyHtml:
        `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.6">` +
        `<p>התקבלה הודעה חדשה במשימה <strong>${input.title.replace(/[<>]/g, "")}</strong> מאת ${input.authorName.replace(/[<>]/g, "")}:</p>` +
        `<p style="margin:16px 0;padding:12px;background:#f4f4f5;border-radius:8px">${safeBody || "—"}</p>` +
        (url ? `<p><a href="${url}">לפתיחת המשימה</a></p>` : "") +
        `</div>`,
    }, TASK_MESSAGE_CONCURRENCY);
    return sent;
  }

  public async notifyTaskDueTomorrow(input: TaskNotificationInput): Promise<number> {
    if (!this.push.isReady()) return 0;
    const text =
      "תזכורת: משימה מסתיימת מחר\n" +
      `משימה: ${input.title}\n` +
      `תת-נושא: ${toHebrewSubtopicLabel(input.subtopic)}\n` +
      `תאריך גמר ביצוע: ${this.formatDate(input.dueDate)}` +
      this.taskLinkSuffix(input.taskId);
    return this.sendToUsers(input.assigneeIds, text, AppUrls.taskDetail(input.taskId), (userId) =>
      `task-due-tomorrow:${input.taskId}:${userId}`,
    );
  }

  public async notifyScheduleCreated(input: ScheduleNotificationInput): Promise<number> {
    if (!this.push.isReady()) return 0;
    const recipientIds = await this.withAdminRecipients(input.participantIds);
    const locationLine = input.location ? `\nמיקום: ${input.location}` : "";
    const text =
      "נקבע לו״ז חדש\n" +
      `כותרת: ${input.title}\n` +
      `תת-נושא: ${toHebrewSubtopicLabel(input.subtopic)}\n` +
      `מועד: ${formatScheduleTime({ starts_at: input.startsAt, ends_at: input.endsAt, all_day: input.allDay })}${locationLine}` +
      this.scheduleLinkSuffix(input.eventId);
    return this.sendToUsers(recipientIds, text, AppUrls.scheduleDetail(input.eventId), (userId) =>
      `schedule-created:${input.eventId}:${userId}`,
    );
  }

  public async notifyDailyDigest(input: DailyDigestInput): Promise<number> {
    if (!this.push.isReady()) return 0;
    const summaryLines =
      input.items.length === 0
        ? ["אין משימות או לו״ז להיום."]
        : [
            `${input.items.length} פריטים להיום — פתחו את ההתראה לצפייה ברשימה.`,
            ...input.items.slice(0, 3).map((item, index) => {
              const subtopic = item.subtopic ? ` · ${toHebrewSubtopicLabel(item.subtopic)}` : "";
              const prefix = item.kind === "schedule" ? "לו״ז" : "משימה";
              return `${index + 1}. [${prefix}] ${item.title}${subtopic}`;
            }),
          ];
    const text =
      `בוקר טוב ${input.userName}\n` +
      "הלו״ז שלך להיום:\n" +
      summaryLines.join("\n");

    const imageUrl = await (await this.images()).createTodolistImageUrl(input.userId, input.dayKey, {
      userName: input.userName,
      dayLabel: this.formatDayLabel(input.dayKey),
      items: input.items.map((item) => ({
        title: item.title,
        timeLabel: item.timeLabel,
        kind: item.kind,
        done: item.timeLabel.includes("בוצע"),
      })),
    });

    return this.sendToUsers(
      [input.userId],
      text,
      AppUrls.getOrigin() || undefined,
      (userId) => `daily-digest:${input.dayKey}:${userId}`,
      imageUrl ?? undefined,
    );
  }

  public async notifyDailyTaskList(input: {
    userId: string;
    userName: string;
    dayKey: string;
    tasks: Array<{ id: string; title: string; dueDate: string | null; subtopic: string | null }>;
  }): Promise<number> {
    return this.notifyDailyDigest({
      userId: input.userId,
      userName: input.userName,
      dayKey: input.dayKey,
      items: input.tasks.map((task) => ({
        id: task.id,
        title: task.title,
        subtopic: task.subtopic,
        timeLabel: this.formatDate(task.dueDate),
        kind: "task" as const,
      })),
    });
  }

  public async notifyPendingUser(input: PendingUserInput): Promise<number> {
    if (!this.push.isReady()) return 0;
    const adminIds = await this.getAdminIds();
    const text =
      "משתמש חדש מחכה להרשאות\n" +
      `שם: ${input.name}\n` +
      `אימייל: ${input.email ?? "לא ידוע"}`;
    return this.sendToUsers(adminIds, text, undefined, (userId) => `pending-user:${input.userId}:${userId}`);
  }

  public async notifyModuleAccessRequest(input: PendingUserInput & { moduleLabel: string }): Promise<number> {
    if (!this.push.isReady()) return 0;
    const adminIds = await this.getAdminIds();
    const text =
      "בקשת הרשאה ממתינה לאישור\n" +
      `שם: ${input.name}\n` +
      `אימייל: ${input.email ?? "לא ידוע"}\n` +
      `מבקש גישה: ${input.moduleLabel}`;
    return this.sendToUsers(adminIds, text, undefined, (userId) => `module-request:${input.userId}:${userId}`);
  }

  public async notifyTaskCloseRequested(input: {
    taskId: string;
    title: string;
    requesterName: string;
    note: string | null;
  }): Promise<number> {
    if (!this.push.isReady()) return 0;
    const adminIds = await this.getAdminIds();
    const noteLine = input.note ? `\nהערה: ${input.note}` : "";
    const text =
      "בקשה לסגירת משימה\n" +
      `משימה: ${input.title}\n` +
      `מבקש: ${input.requesterName}${noteLine}` +
      this.taskLinkSuffix(input.taskId);
    return this.sendToUsers(
      adminIds,
      text,
      AppUrls.taskDetail(input.taskId),
      (userId) => `task-close-requested:${input.taskId}:${userId}:${Date.now()}`,
    );
  }

  public async notifyTaskCloseDecision(input: {
    taskId: string;
    title: string;
    requesterId: string;
    approved: boolean;
    reviewNote?: string | null;
  }): Promise<number> {
    if (!this.push.isReady()) return 0;
    const noteLine = input.reviewNote ? `\nהערת מנהל: ${input.reviewNote}` : "";
    const text = input.approved
      ? `בקשת הסגירה אושרה\nמשימה: ${input.title}${this.taskLinkSuffix(input.taskId)}`
      : `בקשת הסגירה נדחתה\nמשימה: ${input.title}${noteLine}${this.taskLinkSuffix(input.taskId)}`;
    return this.sendToUsers(
      [input.requesterId],
      text,
      AppUrls.taskDetail(input.taskId),
      (userId) =>
        `task-close-decision:${input.taskId}:${input.approved ? "ok" : "no"}:${userId}:${Date.now()}`,
    );
  }

  /** Officers: a candidate did something (upload, questionnaire, exam, checklist) — push to the chosen staff. */
  public async notifyAgamCandidateActivity(input: {
    recipientIds: string[];
    candidateId: string;
    fullName: string;
    action: string;
  }): Promise<number> {
    if (!this.push.isReady() || input.recipientIds.length === 0) return 0;
    const path = `/agam/candidates/${input.candidateId}`;
    const origin = AppUrls.getOrigin();
    const url = origin ? `${origin}${path}` : undefined;
    const text = `פעולה חדשה של מועמד\nמועמד: ${input.fullName}\n${input.action}`;
    const stamp = Date.now();
    return this.sendToUsers(input.recipientIds, text, url, (userId) => `agam-activity:${input.candidateId}:${userId}:${stamp}`);
  }

  public async notifyMalshabimApprovalRequested(input: {
    candidateId: string;
    fullName: string;
    requesterName: string;
  }): Promise<number> {
    if (!this.push.isReady()) return 0;
    const adminIds = await this.getMalshabimApproverIds();
    if (adminIds.length === 0) return 0;
    const url = this.malshabimApprovalsUrl();
    const text =
      "בקשה לאישור מלש״ב\n" +
      `מועמד: ${input.fullName}\n` +
      `נפתח ע״י: ${input.requesterName}` +
      (url ? `\nלאישור מנהל: ${url}` : "");
    return this.sendToUsers(
      adminIds,
      text,
      url || undefined,
      (userId) =>
        `malshabim-approval-requested:${input.candidateId}:${userId}:${Date.now()}`,
    );
  }

  /** Content changed while the file is waiting for manager approval — notify designated approvers only. */
  public async notifyMalshabimCandidateChangedWhileAwaiting(input: {
    candidateId: string;
    fullName: string;
    editorName: string;
    summary: string;
  }): Promise<number> {
    if (!this.push.isReady()) return 0;
    const adminIds = await this.getMalshabimApproverIds();
    if (adminIds.length === 0) return 0;
    const url = this.malshabimCandidateUrl(input.candidateId);
    const text =
      "עודכן תיק שממתין לאישור מנהל\n" +
      `מועמד: ${input.fullName}\n` +
      `ע״י: ${input.editorName}\n` +
      `שינוי: ${input.summary.trim() || "—"}` +
      (url ? `\nלתיק: ${url}` : "");
    return this.sendToUsers(
      adminIds,
      text,
      url || undefined,
      (userId) =>
        `malshabim-awaiting-edit:${input.candidateId}:${userId}:${Date.now()}`,
    );
  }

  /** Manager sent notes — notify creators/interviewers and optionally the manager. */
  public async notifyMalshabimApprovalNotes(input: {
    candidateId: string;
    fullName: string;
    notes: string;
    approverName: string;
    /** @deprecated prefer `recipients` */
    recipientUserId?: string;
    recipientEmail?: string | null;
    recipientName?: string | null;
    recipients?: Array<{
      userId: string;
      email?: string | null;
      name?: string | null;
    }>;
    /** When set, also notify the approving manager (push + email). */
    approverUserId?: string | null;
    approverEmail?: string | null;
  }): Promise<{ push: boolean; email: boolean }> {
    const url = this.malshabimCandidateUrl(input.candidateId);
    const text =
      "הערות מנהל לתיק מלש״ב\n\n" +
      `מועמד: ${input.fullName}\n\n` +
      `מאת: ${input.approverName}\n\n` +
      `הערות:\n${input.notes.trim()}` +
      (url ? `\n\nלתיק: ${url}` : "");

    const safeCandidate = input.fullName.replace(/[<>]/g, "");
    const safeApprover = input.approverName.replace(/[<>]/g, "");
    const safeNotes = input.notes
      .trim()
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\n/g, "<br/>");
    const fingerprint = input.notes.trim().replace(/\s+/g, " ").slice(0, 48);

    const deliverOne = async (opts: {
      userId: string;
      email?: string | null;
      name?: string | null;
      role: "recipient" | "approver";
    }): Promise<{ push: boolean; email: boolean }> => {
      let push = false;
      let email = false;
      if (this.push.isReady() && opts.userId) {
        const key = `malshabim-approval-notes:${input.candidateId}:${opts.role}:${opts.userId}:${fingerprint}`;
        if (await this.reserveDelivery(key)) {
          try {
            push = await this.push.sendTextToUser(
              opts.userId,
              text,
              url || undefined,
            );
            if (!push) await this.releaseDelivery(key);
          } catch (error) {
            await this.releaseDelivery(key);
            console.error("[malshabim-approval-notes-push]", error);
          }
        }
      }
      const address = (opts.email ?? "").trim();
      if (address) {
        const safeName = (opts.name || "שלום").replace(/[<>]/g, "");
        email = await this.push.sendEmailToAddress({
          email: address,
          subject: `הערות מנהל — ${safeCandidate}`,
          bodyHtml:
            `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.6">` +
            `<p>${safeName},</p>` +
            `<p>התקבלו הערות מנהל לתיק <strong>${safeCandidate}</strong> מאת ${safeApprover}:</p>` +
            `<p style="margin:16px 0;padding:12px;background:#f4f4f5;border-radius:8px">${safeNotes || "—"}</p>` +
            (url ? `<p><a href="${url}">לפתיחת התיק</a></p>` : "") +
            `</div>`,
        });
      }
      return { push, email };
    };

    const recipients =
      input.recipients && input.recipients.length > 0
        ? input.recipients
        : input.recipientUserId
          ? [
              {
                userId: input.recipientUserId,
                email: input.recipientEmail,
                name: input.recipientName,
              },
            ]
          : [];

    const seen = new Set<string>();
    let anyPush = false;
    let anyEmail = false;
    for (const recipient of recipients) {
      if (!recipient.userId || seen.has(recipient.userId)) continue;
      seen.add(recipient.userId);
      const result = await deliverOne({
        userId: recipient.userId,
        email: recipient.email,
        name: recipient.name,
        role: "recipient",
      });
      anyPush = anyPush || result.push;
      anyEmail = anyEmail || result.email;
    }

    if (input.approverUserId && !seen.has(input.approverUserId)) {
      const toApprover = await deliverOne({
        userId: input.approverUserId,
        email: input.approverEmail,
        name: input.approverName,
        role: "approver",
      });
      anyPush = anyPush || toApprover.push;
      anyEmail = anyEmail || toApprover.email;
    }

    return { push: anyPush, email: anyEmail };
  }

  public async notifyMalshabimWaitlistCreated(input: {
    entryId: string;
    fullName: string;
    phone: string;
    createdByName: string;
  }): Promise<number> {
    if (!this.push.isReady()) return 0;
    const recipientIds = await this.getMalshabimRecipientIds();
    if (recipientIds.length === 0) return 0;
    const url = this.malshabimWaitlistUrl();
    const text =
      "פנייה חדשה — מחכים לראיון\n\n" +
      `שם: ${input.fullName}\n\n` +
      `טלפון: ${input.phone}\n\n` +
      `נוסף ע״י: ${input.createdByName}` +
      (url ? `\n\nלרשימה: ${url}` : "");
    return this.sendToUsers(
      recipientIds,
      text,
      url || undefined,
      (userId) => `malshabim-waitlist-created:${input.entryId}:${userId}`,
    );
  }

  public async notifyMalshabimInterviewReminder(input: {
    candidateId: string;
    fullName: string;
    interviewAt: string;
    interviewerUserId: string;
  }): Promise<number> {
    if (!this.push.isReady()) return 0;
    const url = this.malshabimCandidateUrl(input.candidateId);
    const text =
      "תזכורת: ריאיון מלש״ב בעוד כשעה\n\n" +
      `מועמד: ${input.fullName}\n\n` +
      `מועד: ${this.formatDate(input.interviewAt)}` +
      (url ? `\n\nקישור לתיק: ${url}` : "");
    return this.sendToUsers(
      [input.interviewerUserId],
      text,
      url || undefined,
      (userId) => `malshabim-interview-reminder:${input.candidateId}:${userId}`,
    );
  }

  /** Notify instruction assignees (push + email when address known). */
  public async notifyMalshabimInstructionAssigned(input: {
    candidateId: string;
    candidateName: string;
    instructionText: string;
    assigneeUserId: string;
    assigneeEmail?: string | null;
    assigneeName?: string | null;
  }): Promise<{ push: boolean; email: boolean }> {
    const url = this.malshabimCandidateUrl(input.candidateId);
    const text =
      "הנחיה לביצוע — מלש״בים\n\n" +
      `מועמד: ${input.candidateName}\n\n` +
      `הנחיה:\n${input.instructionText.trim()}` +
      (url ? `\n\nלתיק: ${url}` : "");

    let push = false;
    if (this.push.isReady() && input.assigneeUserId) {
      const fingerprint = input.instructionText.trim().replace(/\s+/g, " ").slice(0, 48);
      const key = `malshabim-instruction:${input.candidateId}:${input.assigneeUserId}:${fingerprint}`;
      if (await this.reserveDelivery(key)) {
        try {
          push = await this.push.sendTextToUser(input.assigneeUserId, text, url || undefined);
          if (!push) await this.releaseDelivery(key);
        } catch (error) {
          await this.releaseDelivery(key);
          console.error("[malshabim-instruction-push]", error);
        }
      }
    }

    let email = false;
    const address = (input.assigneeEmail ?? "").trim();
    if (address) {
      const safeName = (input.assigneeName || "שלום").replace(/[<>]/g, "");
      const safeCandidate = input.candidateName.replace(/[<>]/g, "");
      const safeBody = input.instructionText
        .trim()
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\n/g, "<br/>");
      email = await this.push.sendEmailToAddress({
        email: address,
        subject: `הנחיה לביצוע — ${safeCandidate}`,
        bodyHtml:
          `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.6">` +
          `<p>${safeName},</p>` +
          `<p>שויכת אליך הנחיה לביצוע עבור המועמד <strong>${safeCandidate}</strong>:</p>` +
          `<p style="margin:16px 0;padding:12px;background:#f4f4f5;border-radius:8px">${safeBody || "—"}</p>` +
          (url ? `<p><a href="${url}">לפתיחת התיק</a></p>` : "") +
          `</div>`,
      });
    }

    return { push, email };
  }

  /** Daily 10:00 Israel digest of מחכים לראיון for malshabim module users. */
  public async notifyMalshabimWaitlistMorningDigest(input: {
    dayKey: string;
    entries: Array<{ full_name: string; phone: string }>;
  }): Promise<number> {
    if (!this.push.isReady()) return 0;
    if (input.entries.length === 0) return 0;

    const recipientIds = await this.getMalshabimRecipientIds();
    if (recipientIds.length === 0) return 0;

    const maxNames = 12;
    const nameLines = input.entries.slice(0, maxNames).map((entry, index) => {
      const phone = entry.phone?.trim() ? ` · ${entry.phone.trim()}` : "";
      return `${index + 1}. ${entry.full_name || "ללא שם"}${phone}`;
    });
    const remaining = input.entries.length - nameLines.length;
    const moreLine =
      remaining > 0 ? `\n…ועוד ${remaining} ממתינים` : "";
    const url = this.malshabimWaitlistUrl();
    const text =
      "היי — רשימת מחכים לראיון להיום\n" +
      `סה״כ ממתינים: ${input.entries.length}\n` +
      nameLines.join("\n") +
      moreLine +
      (url ? `\nלפתיחת הרשימה: ${url}` : "");

    return this.sendToUsers(
      recipientIds,
      text,
      url || undefined,
      (userId) => `malshabim-waitlist-morning:${input.dayKey}:${userId}`,
    );
  }

  private async getMalshabimAdminIds(): Promise<string[]> {
    const users = await new ModuleRoleService().listModuleUsers("malshabim");
    return users.filter((user) => user.role === "admin").map((user) => user.user_id);
  }

  /** Only designated candidate approvers (ישראל / קובי), not every malshabim admin. */
  private async getMalshabimApproverIds(): Promise<string[]> {
    const users = await new ModuleRoleService().listModuleUsers("malshabim");
    return users
      .filter(
        (user) =>
          user.role === "admin" &&
          isMalshabimCandidateApprover({ name: user.name, email: user.email }),
      )
      .map((user) => user.user_id);
  }

  private async emailUsers(
    userIds: string[],
    input: { subject: string; bodyHtml: string },
    concurrency = 1,
  ): Promise<number> {
    const uniqueIds = [...new Set(userIds.filter(Boolean))];
    if (uniqueIds.length === 0 || !this.push.isReady()) return 0;
    const db = this.getDb();
    const rows = await db<Array<{ id: string; email: string | null }>>`
      select id, email from profiles where id = any(${uniqueIds}::uuid[])
    `;
    let sent = 0;
    await forEachWithConcurrency(rows, concurrency, async (row) => {
      const address = (row.email ?? "").trim();
      if (!address) return;
      const ok = await this.push.sendEmailToAddress({
        email: address,
        subject: input.subject,
        bodyHtml: input.bodyHtml,
      });
      if (ok) sent += 1;
    });
    return sent;
  }

  private taskEmailHtml(input: {
    heading: string;
    title: string;
    subtopic: string;
    dueDate: string | null;
    url?: string;
  }): string {
    const safeTitle = input.title.replace(/[<>]/g, "");
    const safeSub = toHebrewSubtopicLabel(input.subtopic).replace(/[<>]/g, "");
    return (
      `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.6">` +
      `<p><strong>${input.heading.replace(/[<>]/g, "")}</strong></p>` +
      `<p>משימה: ${safeTitle}<br/>תת-נושא: ${safeSub}<br/>תאריך גמר ביצוע: ${this.formatDate(input.dueDate)}</p>` +
      (input.url ? `<p><a href="${input.url}">לפתיחת המשימה</a></p>` : "") +
      `</div>`
    );
  }

  private async getMalshabimRecipientIds(): Promise<string[]> {
    const users = await new ModuleRoleService().listModuleUsers("malshabim");
    return [...new Set(users.map((user) => user.user_id).filter(Boolean))];
  }

  private malshabimCandidateUrl(candidateId: string): string {
    const origin = AppUrls.getOrigin();
    const path = `/malshabim/candidates/${candidateId}`;
    return origin ? `${origin}${path}` : path;
  }

  private malshabimWaitlistUrl(): string {
    const origin = AppUrls.getOrigin();
    const path = "/malshabim/waitlist";
    return origin ? `${origin}${path}` : path;
  }

  private malshabimApprovalsUrl(): string {
    const origin = AppUrls.getOrigin();
    const path = "/malshabim/admin/approvals";
    return origin ? `${origin}${path}` : path;
  }

  private async withAdminRecipients(userIds: string[]): Promise<string[]> {
    const adminIds = await this.getAdminIds();
    return [...new Set([...userIds, ...adminIds])];
  }

  private async getAdminIds(): Promise<string[]> {
    const db = this.getDb();
    const rows = await db<Array<{ id: string }>>`
      select id from profiles
      where role = 'admin' and is_approved = true
    `;
    return rows.map((row) => row.id);
  }

  private async sendToUsers(
    userIds: string[],
    text: string,
    url: string | undefined,
    keyForUser: (userId: string) => string,
    imageUrl?: string,
    concurrency = 1,
  ): Promise<number> {
    const uniqueIds = [...new Set(userIds.filter(Boolean))];
    let sent = 0;
    await forEachWithConcurrency(uniqueIds, concurrency, async (userId) => {
      const key = keyForUser(userId);
      if (!(await this.reserveDelivery(key))) return;
      try {
        const delivered = await this.push.sendTextToUser(userId, text, url, imageUrl);
        if (delivered) {
          sent += 1;
        } else {
          await this.releaseDelivery(key);
        }
      } catch (error) {
        await this.releaseDelivery(key);
        console.error("[notification-send]", key, error);
      }
    });
    return sent;
  }

  private async reserveDelivery(key: string): Promise<boolean> {
    const db = this.getDb();
    try {
      const rows = await db<Array<{ id: string }>>`
        insert into notification_deliveries (notification_key)
        values (${key})
        on conflict (notification_key) do nothing
        returning id
      `;
      return rows.length > 0;
    } catch {
      return false;
    }
  }

  private async releaseDelivery(key: string): Promise<void> {
    const db = this.getDb();
    try {
      await db`delete from notification_deliveries where notification_key = ${key}`;
    } catch (error) {
      console.error("[notification-release]", key, error);
    }
  }

  private taskLinkSuffix(taskId: string): string {
    const url = AppUrls.taskDetail(taskId);
    if (!url) return "";
    return `\nקישור למשימה: ${url}`;
  }

  private scheduleLinkSuffix(eventId: string): string {
    const url = AppUrls.scheduleDetail(eventId);
    if (!url) return "";
    return `\nקישור ללו״ז: ${url}`;
  }

  private formatDayLabel(dayKey: string): string {
    const date = new Date(`${dayKey}T12:00:00`);
    if (Number.isNaN(date.getTime())) return dayKey;
    return date.toLocaleDateString("he-IL", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  }

  private formatDate(value: string | null): string {
    if (!value) return "ללא תאריך";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "ללא תאריך";
    return date.toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short" });
  }
}
