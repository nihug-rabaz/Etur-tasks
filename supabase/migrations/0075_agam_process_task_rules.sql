-- Manager process tasks ("התראות למנהלים"): per-rule overrides of the built-in defaults,
-- and which task each rule created per cycle (so edits and re-assignment find their tasks).
create table if not exists public.agam_process_task_rules (
  key text primary key,
  enabled boolean not null default true,
  anchor text not null,
  offset_days integer not null,
  title text not null,
  description text,
  updated_at timestamptz not null default now()
);

create table if not exists public.agam_process_task_links (
  cycle_id uuid not null references public.agam_cycles (id) on delete cascade,
  rule_key text not null,
  task_id uuid not null references public.tasks (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (cycle_id, rule_key)
);

create index if not exists idx_agam_process_task_links_task on public.agam_process_task_links (task_id);

-- Link tasks that were created (by title) before this migration.
insert into public.agam_process_task_links (cycle_id, rule_key, task_id)
select distinct on (t.agam_cycle_id, d.key) t.agam_cycle_id, d.key, t.id
from public.tasks t
join (values
  ('hasbara_venue', 'כנס הסברה — שריון אולם ודוברים'),
  ('hasbara_notify_commanders', 'כנס הסברה — עדכון מפקדים ושלישות'),
  ('hasbara_final_prep', 'כנס הסברה — היערכות אחרונה'),
  ('hasbara_course_format', 'לבדוק מתכונת קורס קצינים ומגבלות שיבוץ'),
  ('hasbara_attendance', 'כנס הסברה — טבלת נוכחות'),
  ('hasbara_follow_up', 'כנס הסברה — המשך תהליך'),
  ('selection_bookings', 'יום מיונים — שריונים וזימונים'),
  ('selection_notify', 'יום מיונים — עדכון מפקדים ומועמדים'),
  ('selection_final_prep', 'יום מיונים — היערכות אחרונה'),
  ('selection_summary', 'יום מיונים — סיכום והמשך'),
  ('selection_mabdak', 'יום מיונים — מבדקים וחוו״ד'),
  ('prep_bookings', 'יום מכין — שריונים וזימונים'),
  ('prep_notify', 'יום מכין — עדכון מפקדים ומועמדים'),
  ('prep_final_prep', 'יום מכין — היערכות אחרונה'),
  ('prep_mabdak_list', 'יום מכין — הכנה למבדקים'),
  ('smach_schedule_raan', 'לקבוע ראיונות עם רע״ן משא״ן'),
  ('raan_service_extension', 'להחתים על הארכת שירות'),
  ('intake_arrival', 'קליטה לבה״ד 1 — הנחיות הגעה'),
  ('intake_day', 'קליטה לבה״ד 1 — ביום הקליטה'),
  ('intake_aqua_allocations', 'לשבת עם אקווה על ההקצאות של המחזור'),
  ('intake_after', 'קליטה לבה״ד 1 — אחרי הקליטה')
) as d(key, title) on d.title = t.title
where t.origin = 'agam' and t.agam_cycle_id is not null and t.agam_candidate_id is null
order by t.agam_cycle_id, d.key, t.created_at asc
on conflict do nothing;
