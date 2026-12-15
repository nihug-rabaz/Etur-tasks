-- Staff who receive the automatic Agam process tasks (one copy per task, shared assignees).
-- Empty → tasks go to whoever set the milestone date (previous behaviour).
alter table public.agam_org_settings
  add column if not exists process_manager_ids uuid[] not null default '{}';
