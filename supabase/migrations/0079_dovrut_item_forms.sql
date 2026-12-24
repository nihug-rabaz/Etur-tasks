-- Dovrut: a permanent link for someone outside the system (the IDF spokesperson) to send in items.

create table if not exists public.dovrut_item_forms (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  -- Who has the link, for example דו״צ.
  name text not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- Where an item came from. Empty for items that were created in the system.
alter table public.dovrut_concepts
  add column if not exists intake_form_id uuid references public.dovrut_item_forms (id) on delete set null,
  add column if not exists intake_source text,
  add column if not exists submitter_name text,
  add column if not exists submitter_phone text;

create index if not exists idx_dovrut_concepts_intake_form
  on public.dovrut_concepts (intake_form_id) where intake_form_id is not null;
