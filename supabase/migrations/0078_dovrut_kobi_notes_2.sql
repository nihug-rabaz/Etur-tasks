-- Dovrut: domains on projects, and video files of social items.

alter table public.dovrut_projects
  add column if not exists domains text[] not null default '{}';

-- draft_videos on an item holds the ids of its files.
create table if not exists public.dovrut_files (
  id uuid primary key default gen_random_uuid(),
  concept_id uuid not null references public.dovrut_concepts (id) on delete cascade,
  name text not null,
  content_type text not null,
  size bigint not null,
  -- One of the two: a private blob, or the bytes themselves when no blob store is configured.
  blob_url text,
  data_base64 text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_dovrut_files_concept on public.dovrut_files (concept_id);
