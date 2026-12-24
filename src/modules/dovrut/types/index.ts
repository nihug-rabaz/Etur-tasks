export type DovrutProjectStatus = "active" | "completed" | "on_hold" | "draft";

export type DovrutCampaignStatus = "active" | "completed" | "on_hold" | "draft";

export type DovrutConceptType = "article_interview" | "social_media";

/** Key of a domain in dovrut_message_groups (managed on the messages screen). */
export type DovrutDomain = string;

export type DovrutWorkStatus =
  | "planning"
  | "production"
  | "waiting_approvals"
  | "waiting_publish"
  | "approved";

export type DovrutWorkStatusArticle = DovrutWorkStatus;
export type DovrutWorkStatusSocial = DovrutWorkStatus;

export type DovrutApprovalStatus =
  | "waiting_spokesperson_officer"
  | "waiting_branch_head"
  | "waiting_deputy_commander"
  | "waiting_chief_rabbi"
  | "waiting_command_rabbi"
  | "approved";

export type DovrutContentType = "carousel" | "video" | "image" | "reels" | "text";

export type DovrutActivityAction =
  | "created"
  | "updated"
  | "status_changed"
  | "approval_changed"
  | "deleted";

export interface DovrutCampaign {
  id: string;
  name: string;
  description: string | null;
  status: DovrutCampaignStatus;
  deleted_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface DovrutProject {
  id: string;
  name: string;
  description: string | null;
  target_audiences: string[];
  domains: DovrutDomain[];
  status: DovrutProjectStatus;
  campaign_id: string | null;
  ended_at: string | null;
  deleted_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  campaign_name?: string | null;
}

export interface DovrutConcept {
  id: string;
  name: string;
  project_id: string | null;
  type: DovrutConceptType;
  domain: DovrutDomain | null;
  domains: DovrutDomain[];
  interviewees: string[];
  media_outlet: string | null;
  interviewer: string | null;
  needs_briefing: boolean;
  requires_chief_rabbi: boolean;
  requires_deputy_commander: boolean;
  requires_branch_head: boolean;
  target_audience: string | null;
  target_audiences: string[];
  link: string | null;
  details: string | null;
  notes: string | null;
  work_status_article: DovrutWorkStatusArticle | null;
  content_type: DovrutContentType | null;
  draft_text: string | null;
  draft_images: string[];
  draft_videos: string[];
  partners: string[];
  work_status_social: DovrutWorkStatusSocial | null;
  approval_status: DovrutApprovalStatus | null;
  rejection_reason: string | null;
  rejected_at_step: string | null;
  last_rejection_date: string | null;
  last_approval_note?: string | null;
  approval_dispatch_sent_at?: string | null;
  briefing_done_at?: string | null;
  archived_at?: string | null;
  linked_task_id: string | null;
  is_draft: boolean;
  last_opened_at: string | null;
  deleted_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  project_name?: string;
  /** Who sent the item in through a form link; empty for items created in the system. */
  intake_source?: string | null;
  submitter_name?: string | null;
  submitter_phone?: string | null;
}

/** The choices of the form behind a link. Whoever has the link sees them. */
export interface DovrutItemFormOptions {
  projects: Array<{ value: string; label: string }>;
  audiences: Array<{ value: string; label: string }>;
  domains: Array<{ value: string; label: string }>;
}

export interface DovrutItemForm {
  id: string;
  token: string;
  name: string;
  created_by: string | null;
  created_at: string;
  item_count?: number;
}

export interface DovrutActivityLog {
  id: string;
  concept_id: string | null;
  project_id: string | null;
  action_type: DovrutActivityAction;
  field_changed: string | null;
  old_value: string | null;
  new_value: string | null;
  details: string | null;
  user_name: string;
  user_email: string | null;
  created_at: string;
}

export type DovrutMessageGroupKind = "audience" | "domain";

/** A target audience or a domain. `key` is the value stored on items. */
export interface DovrutMessageGroup {
  id: string;
  kind: DovrutMessageGroupKind;
  key: string;
  label: string;
}

export interface DovrutAudienceMessage {
  id: string;
  /** null = the message belongs to the domain only. */
  audience: string | null;
  domain: DovrutDomain | null;
  title: string;
  body: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type DovrutItem = DovrutConcept;

export interface DovrutInquirySubject {
  id: string;
  name: string;
  rank: string | null;
  age: number | null;
  birth_date: string | null;
  hometown: string | null;
  family_status: string | null;
  enlistment_year: number | null;
  years_in_role: number | null;
  role_started_at: string | null;
  role_title: string | null;
  previous_roles: string | null;
  bio: string;
  notes: string | null;
  deleted_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}
