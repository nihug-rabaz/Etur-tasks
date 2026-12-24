import {
  isSocialContentMissing,
  isVideoItem,
  itemWorkStatus,
  socialKindLabel,
} from "@/modules/dovrut/lib/item-display";
import { AppUrls } from "@/lib/urls/app-urls";
import { APPROVAL_STATUS_LABELS } from "@/modules/dovrut/lib/approval-flows";
import { shortBlurb } from "@/modules/dovrut/lib/text";
import { buildWaMeUrl } from "@/modules/dovrut/lib/wa-me";
import { DovrutApprovalTokenService } from "@/modules/dovrut/services/approval-token.service";
import { DovrutConceptService } from "@/modules/dovrut/services/concept.service";
import {
  DovrutWorkflowSettingsService,
  type DovrutWorkflowPhones,
} from "@/modules/dovrut/services/workflow-settings.service";
import type { DovrutApprovalStatus, DovrutConcept } from "@/modules/dovrut/types";

function phoneForStep(step: DovrutApprovalStatus, phones: DovrutWorkflowPhones): string {
  switch (step) {
    case "waiting_branch_head":
      return phones.branch_head;
    case "waiting_deputy_commander":
      return phones.deputy_commander;
    case "waiting_chief_rabbi":
      return phones.chief_rabbi;
    case "waiting_spokesperson_officer":
      return phones.idf_spokesperson;
    default:
      return "";
  }
}

/** Longer messages may not fit in a WhatsApp link; the page behind the link lists everything. */
const MAX_NAMES = 15;

export class DovrutDispatchError extends Error {}

/** Builds one WhatsApp message with one link for one or more items waiting for the same approver. */
export class DovrutApprovalDispatchService {
  private readonly concepts = new DovrutConceptService();

  public async dispatch(conceptIds: string[], createdBy: string) {
    const ids = [...new Set(conceptIds)];
    const items = (await this.concepts.getByIds(ids)).filter(
      (row) => !row.deleted_at && !row.archived_at,
    );
    if (items.some((item) => itemWorkStatus(item) === "approved")) {
      throw new DovrutDispatchError("אחד האייטמים כבר פורסם");
    }
    if (items.length === 0 || items.length !== ids.length) {
      throw new DovrutDispatchError("חלק מהאייטמים לא נמצאו — רעננו את המסך");
    }
    const step = items[0].approval_status;
    if (!step || step === "approved") throw new DovrutDispatchError("אין שלב אישור פעיל");
    if (items.some((item) => item.approval_status !== step)) {
      throw new DovrutDispatchError("אפשר לשלוח יחד רק אייטמים שממתינים לאותו מאשר");
    }

    const empty = items.find(isSocialContentMissing);
    if (empty) {
      throw new DovrutDispatchError(
        isVideoItem(empty)
          ? `חסר קובץ וידאו באייטם ״${empty.name}״`
          : `חסר טקסט לפוסט באייטם ״${empty.name}״`,
      );
    }

    const link = await new DovrutApprovalTokenService().createBatch(ids, step, createdBy);
    const url = `${AppUrls.getOrigin() || ""}/dovrut-approve/${link}`;
    const { phones } = await new DovrutWorkflowSettingsService().get();
    const phone = phoneForStep(step, phones).trim();

    const lines =
      items.length === 1
        ? [`*אישור דוברות* — ${items[0].name}`, ...this.itemLines(items[0])]
        : [
            `*אישור דוברות* — ${items.length} אייטמים`,
            "",
            ...items.slice(0, MAX_NAMES).map((item, index) => `${index + 1}. ${item.name}`),
            ...(items.length > MAX_NAMES ? [`ועוד ${items.length - MAX_NAMES}`] : []),
          ];
    const message = [...lines, "", `לצפייה ולאישור: ${url}`].join("\n");

    // Clicking "send" marks dispatch even if the user never presses send in WhatsApp.
    const updated = await Promise.all(
      ids.map((id) => this.concepts.markApprovalDispatched(id)),
    );

    return {
      url,
      message,
      waMeUrl: buildWaMeUrl(phone, message),
      phoneConfigured: Boolean(phone),
      stepLabel: APPROVAL_STATUS_LABELS[step],
      concepts: updated,
    };
  }

  private itemLines(item: DovrutConcept): string[] {
    const interviewees = (item.interviewees ?? []).filter(Boolean);
    const kind = socialKindLabel(item);
    return [
      kind ? `סוג: ${kind}` : "",
      shortBlurb(item.type === "social_media" ? item.draft_text : item.details, 160),
      interviewees.length > 0 ? `מרואיינים: ${interviewees.join(", ")}` : "",
    ].filter(Boolean);
  }
}
