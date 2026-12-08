-- Allow standalone items (no project) and track approval WhatsApp dispatch.
alter table public.dovrut_concepts
  alter column project_id drop not null;

alter table public.dovrut_concepts
  add column if not exists approval_dispatch_sent_at timestamptz;

create index if not exists idx_dovrut_concepts_approval_dispatch_sent
  on public.dovrut_concepts (approval_dispatch_sent_at)
  where approval_dispatch_sent_at is not null;
