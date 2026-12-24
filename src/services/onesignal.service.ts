import { AppUrls } from "@/lib/urls/app-urls";
import { OneSignalServerConfig } from "@/lib/onesignal/onesignal-server-config";

export interface PushPayload {
  heading: string;
  content: string;
  url?: string;
  /** Public HTTPS image URL for rich push (Android big picture / iOS attachment / Chrome web). */
  imageUrl?: string;
}

export class OneSignalService {
  public isReady(): boolean {
    return OneSignalServerConfig.isSendReady();
  }

  /** Send a test push to a single user, identified by their profile id. */
  public async sendTestPush(
    userId: string,
    options?: { imageUrl?: string },
  ): Promise<{ notificationId: string }> {
    return this.sendPushToUser(userId, {
      heading: "בדיקת התראה",
      content: options?.imageUrl
        ? "זו הודעת בדיקה עם תמונת רשימת משימות"
        : "זו הודעת בדיקה מניהול משימות",
      url: AppUrls.getOrigin() || undefined,
      imageUrl: options?.imageUrl,
    });
  }

  public async sendPushToUser(userId: string, payload: PushPayload): Promise<{ notificationId: string }> {
    if (!OneSignalServerConfig.isSendReady()) {
      throw new Error("MISSING_REST_API_KEY");
    }
    const body = this.buildPayload(payload, {
      include_aliases: { external_id: [userId] },
    });
    return this.postNotification(body);
  }

  public async sendDirectMessages(
    userIds: string[],
    message: string,
    url?: string,
  ): Promise<{ sent: number; failed: number; total: number }> {
    const uniqueIds = [...new Set(userIds.filter(Boolean))];
    if (uniqueIds.length === 0) {
      return { sent: 0, failed: 0, total: 0 };
    }
    if (!OneSignalServerConfig.isSendReady()) {
      return { sent: 0, failed: uniqueIds.length, total: uniqueIds.length };
    }

    const payload = this.messageToPayload(message, url);
    let sent = 0;
    let failed = 0;

    for (const userId of uniqueIds) {
      try {
        await this.sendPushToUser(userId, payload);
        sent += 1;
      } catch (error) {
        if (error instanceof Error && error.message === "USER_NOT_SUBSCRIBED") {
          failed += 1;
          continue;
        }
        console.error("[onesignal-direct]", userId, error);
        failed += 1;
      }
    }

    return { sent, failed, total: uniqueIds.length };
  }

  public async broadcastToSubscribedUsers(
    message: string,
    url?: string,
  ): Promise<{ sent: number; failed: number; total: number }> {
    if (!OneSignalServerConfig.isSendReady()) {
      return { sent: 0, failed: 0, total: 0 };
    }

    const payload = this.buildPayload(this.messageToPayload(message, url), {
      included_segments: ["Subscribed Users"],
    });

    try {
      await this.postNotification(payload);
      return { sent: 1, failed: 0, total: 1 };
    } catch (error) {
      console.error("[onesignal-broadcast]", error);
      return { sent: 0, failed: 1, total: 1 };
    }
  }

  /** Sends a plain-text notification, splitting the first line into the push heading. */
  public async sendTextToUser(
    userId: string,
    text: string,
    url?: string,
    imageUrl?: string,
  ): Promise<boolean> {
    if (!OneSignalServerConfig.isSendReady()) return false;
    try {
      await this.sendPushToUser(userId, this.messageToPayload(text, url, imageUrl));
      return true;
    } catch (error) {
      if (error instanceof Error && error.message === "USER_NOT_SUBSCRIBED") {
        return false;
      }
      throw error;
    }
  }

  /** Send email via OneSignal (creates email subscription from address if needed). */
  public async sendEmailToAddress(input: {
    email: string;
    subject: string;
    bodyHtml: string;
  }): Promise<boolean> {
    if (!OneSignalServerConfig.isSendReady()) return false;
    const email = input.email.trim().toLowerCase();
    if (!email.includes("@")) return false;
    try {
      await this.postNotification({
        app_id: OneSignalServerConfig.appId(),
        include_email_tokens: [email],
        email_subject: input.subject,
        email_body: input.bodyHtml,
        target_channel: "email",
      });
      return true;
    } catch (error) {
      console.error("[onesignal-email]", email, error);
      return false;
    }
  }

  public async hasPushSubscription(userId: string): Promise<boolean> {
    if (!OneSignalServerConfig.isSendReady() || !userId) return false;

    const response = await fetch(
      `https://api.onesignal.com/apps/${OneSignalServerConfig.appId()}/users/by/external_id/${encodeURIComponent(userId)}`,
      {
        headers: {
          Authorization: `Key ${OneSignalServerConfig.restApiKey()}`,
        },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (response.status === 404) return false;
    if (!response.ok) return false;

    const data = (await response.json().catch(() => null)) as {
      subscriptions?: Array<{ type?: string; enabled?: boolean; token?: string }>;
    } | null;
    return Boolean(
      data?.subscriptions?.some(
        (subscription) => subscription.enabled !== false && Boolean(subscription.token),
      ),
    );
  }

  public messageToPayload(message: string, url?: string, imageUrl?: string): PushPayload {
    const lines = message.split("\n").filter((line) => line.length > 0);
    const heading = lines[0] ?? "התראה";
    const content = lines.slice(1).join("\n") || heading;
    const extractedUrl = url ?? this.extractUrl(message);
    return { heading, content, url: extractedUrl, imageUrl };
  }

  private buildPayload(
    payload: PushPayload,
    targeting: Record<string, unknown>,
  ): Record<string, unknown> {
    const body: Record<string, unknown> = {
      app_id: OneSignalServerConfig.appId(),
      target_channel: "push",
      ...targeting,
      headings: { he: payload.heading, en: payload.heading },
      contents: { he: payload.content, en: payload.content },
    };
    if (payload.url) body.url = this.markAsPush(payload.url);
    if (payload.imageUrl) {
      // Expandable rich preview (pull down / expand on Android & Chrome).
      body.chrome_web_image = payload.imageUrl;
      body.big_picture = payload.imageUrl;
      body.huawei_big_picture = payload.imageUrl;
      body.adm_big_picture = payload.imageUrl;
      body.ios_attachments = { id: payload.imageUrl };
      body.mutable_content = true;
      body.priority = 10;
      body.android_visibility = 1;
      body.web_push_topic = `etur-rich-${Date.now()}`;
    }
    return body;
  }

  /** Our own pages, opened from a notification, skip the intro (see intro-splash.tsx). */
  private markAsPush(raw: string): string {
    const origin = AppUrls.getOrigin();
    if (!origin || !URL.canParse(raw)) return raw;
    const url = new URL(raw);
    if (url.origin !== new URL(origin).origin || url.pathname === "/") return raw;
    url.searchParams.set("push", "1");
    return url.toString();
  }

  private extractUrl(message: string): string | undefined {
    const match = message.match(/https?:\/\/\S+/);
    return match?.[0];
  }

  private async postNotification(body: Record<string, unknown>): Promise<{ notificationId: string }> {
    const response = await fetch("https://api.onesignal.com/notifications", {
      method: "POST",
      headers: {
        Authorization: `Key ${OneSignalServerConfig.restApiKey()}`,
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    const data = (await response.json().catch(() => ({}))) as {
      id?: string;
      errors?: unknown;
    };
    if (!response.ok || !data.id) {
      throw new Error(this.formatSendError(data.errors) || "SEND_FAILED");
    }
    return { notificationId: data.id };
  }

  private formatSendError(errors: unknown): string {
    if (errors && typeof errors === "object" && "invalid_aliases" in errors) {
      return "USER_NOT_SUBSCRIBED";
    }
    return this.formatError(errors);
  }

  private formatError(errors: unknown): string {
    if (!errors) return "";
    if (typeof errors === "string") return errors;
    if (Array.isArray(errors)) return errors.map((item) => String(item)).join(", ");
    if (typeof errors === "object") return JSON.stringify(errors);
    return String(errors);
  }
}
