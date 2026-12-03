-- Users who try to enter a module (e.g. Agam evaluator portal) without a role
-- are recorded here so admins can approve them from user management.
create table if not exists public.module_access_requests (
  user_id uuid not null references public.profiles (id) on delete cascade,
  module_id text not null,
  requested_role text not null default 'user',
  status text not null default 'pending' check (status in ('pending', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, module_id)
);

create index if not exists idx_module_access_requests_status
  on public.module_access_requests (status);
