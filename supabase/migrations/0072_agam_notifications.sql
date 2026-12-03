-- Automatic push notifications to Agam candidates: per-rule settings, manual recipients, delivery log.
create table if not exists public.agam_notification_rules (
  key text primary key,
  enabled boolean not null default false,
  anchor text not null,
  offset_days integer not null,
  send_time text not null default '10:00',
  audience text not null default 'all' check (audience in ('all', 'needs_sakmar', 'selected')),
  title text not null,
  body text not null,
  link_url text,
  updated_at timestamptz not null default now()
);

create table if not exists public.agam_notification_targets (
  rule_key text not null,
  candidate_id uuid not null references public.agam_candidates (id) on delete cascade,
  primary key (rule_key, candidate_id)
);

create table if not exists public.agam_notification_log (
  rule_key text not null,
  candidate_id uuid not null references public.agam_candidates (id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (rule_key, candidate_id)
);

create index if not exists idx_agam_notification_log_rule on public.agam_notification_log (rule_key);
