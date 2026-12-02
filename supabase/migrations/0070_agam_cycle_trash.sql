-- Cycle recycle bin: a deleted yearbook is soft-deleted (deleted_at) until restored or purged.

alter table public.agam_cycles
  add column if not exists deleted_at timestamptz;

create index if not exists agam_cycles_deleted_at_idx
  on public.agam_cycles (deleted_at)
  where deleted_at is not null;
