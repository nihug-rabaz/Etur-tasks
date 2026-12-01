-- Production schema repair: objects that exist in the repo migrations but were missing in production.
-- Every statement is idempotent (if not exists / create or replace / on conflict do nothing).
-- Migration 0064's destructive cleanup (delete of exam-only סמ״ח rows) is intentionally NOT included here.

-- 0061: candidate knowledge exam attempts
create table if not exists public.agam_candidate_exam_attempts (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.agam_candidates (id) on delete cascade,
  exam_id text not null,
  answers jsonb not null default '{}'::jsonb,
  answered_count integer not null default 0,
  question_count integer not null default 0,
  status text not null default 'in_progress'
    check (status in ('in_progress', 'submitted')),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists agam_candidate_exam_attempts_candidate_idx
  on public.agam_candidate_exam_attempts (candidate_id);

create index if not exists agam_candidate_exam_attempts_candidate_exam_idx
  on public.agam_candidate_exam_attempts (candidate_id, exam_id);

create unique index if not exists agam_candidate_exam_attempts_active_uidx
  on public.agam_candidate_exam_attempts (candidate_id, exam_id)
  where status = 'in_progress';

-- 0062: per-cycle exam openings
alter table public.agam_cycles
  add column if not exists exam_openings jsonb not null default '{}'::jsonb;

-- 0063: active cycle pin for evaluators
alter table public.agam_org_settings
  add column if not exists active_cycle_id uuid references public.agam_cycles(id) on delete set null;

-- 0064: exam results per candidate (table + backfill only)
create table if not exists public.agam_exam_results (
  candidate_id uuid not null references public.agam_candidates(id) on delete cascade,
  test_key text not null check (test_key ~ '^(mikraot_israel|weapon_test|fitness_run|fitness_strength)_[1-4]$'),
  score numeric,
  run_time text,
  count integer,
  pass boolean,
  updated_by_id uuid references public.profiles(id) on delete set null,
  updated_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (candidate_id, test_key)
);

insert into public.agam_exam_results (candidate_id, test_key, score, run_time, count, pass, updated_by_id, updated_by_name, updated_at)
select distinct on (src.candidate_id, src.test_key)
  src.candidate_id,
  src.test_key,
  case when src.family in ('mikraot_israel', 'weapon_test') and src.raw ~ '^\d+(\.\d+)?$' then src.raw::numeric end,
  case when src.family = 'fitness_run' then src.raw end,
  case when src.family = 'fitness_strength' and src.raw ~ '^\d+$' then src.raw::integer end,
  src.pass,
  src.evaluator_id,
  src.evaluator_name,
  src.updated_at
from (
  select
    s.candidate_id,
    s.evaluator_id,
    s.evaluator_name,
    s.updated_at,
    e.key = k.test_key as is_modern,
    k.test_key,
    regexp_replace(k.test_key, '_[1-4]$', '') as family,
    nullif(coalesce(e.value->>'score', e.value->>'time', e.value->>'count', e.value->>'datum'), '') as raw,
    (e.value->>'pass')::boolean as pass
  from public.agam_smach_evaluations s
  cross join lateral jsonb_each(case when jsonb_typeof(s.threshold_tests) = 'object' then s.threshold_tests else '{}'::jsonb end) e
  cross join lateral (
    select case when e.key ~ '^(mikraot_israel|weapon_test|fitness_run|fitness_strength)$' then e.key || '_1' else e.key end as test_key
  ) k
  where k.test_key ~ '^(mikraot_israel|weapon_test|fitness_run|fitness_strength)_[1-4]$'
) src
where src.raw is not null
order by src.candidate_id, src.test_key, src.updated_at desc, src.is_modern desc
on conflict (candidate_id, test_key) do nothing;

-- 0004: task_details view (latest definition)
create or replace view public.task_details as
select
  t.id,
  t.title,
  t.description,
  t.subtopic_id,
  t.project_id,
  coalesce(
    (select ta.user_id from public.task_assignees ta where ta.task_id = t.id order by ta.user_id limit 1),
    t.assigned_to
  ) as assigned_to,
  t.created_by,
  t.priority,
  t.status,
  t.due_date,
  t.created_at,
  t.updated_at,
  s.name as subtopic_name,
  d.name as domain_name,
  p.name as project_name,
  (
    select string_agg(pr.name, ', ' order by pr.name)
    from public.task_assignees ta
    join public.profiles pr on pr.id = ta.user_id
    where ta.task_id = t.id
  ) as assignee_name,
  coalesce(
    (
      select array_agg(ta.user_id order by ta.user_id)
      from public.task_assignees ta
      where ta.task_id = t.id
    ),
    array[]::uuid[]
  ) as assignee_ids
from public.tasks t
join public.subtopics s on s.id = t.subtopic_id
join public.domains d on d.id = s.domain_id
left join public.projects p on p.id = t.project_id;

-- 0009: calendar_event_details view
create or replace view public.calendar_event_details as
select
  e.id,
  e.title,
  e.description,
  e.subtopic_id,
  e.location,
  e.starts_at,
  e.ends_at,
  e.all_day,
  e.created_by,
  e.cancelled_at,
  e.created_at,
  e.updated_at,
  s.name as subtopic_name,
  d.name as domain_name,
  (
    select string_agg(pr.name, ', ' order by pr.name)
    from public.calendar_event_participants cep
    join public.profiles pr on pr.id = cep.user_id
    where cep.event_id = e.id
  ) as participant_name,
  coalesce(
    (
      select array_agg(cep.user_id order by cep.user_id)
      from public.calendar_event_participants cep
      where cep.event_id = e.id
    ),
    array[]::uuid[]
  ) as participant_ids
from public.calendar_events e
join public.subtopics s on s.id = e.subtopic_id
join public.domains d on d.id = s.domain_id;
