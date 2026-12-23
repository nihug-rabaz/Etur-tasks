-- Dovrut: "waiting for publish" stage, one approval link for several items, message lists, news results.

-- 1) New stage between production and published ('approved' in the DB)
alter table public.dovrut_concepts drop constraint if exists dovrut_concepts_work_status_article_check;
alter table public.dovrut_concepts
  add constraint dovrut_concepts_work_status_article_check
  check (
    work_status_article is null
    or work_status_article in ('planning', 'waiting_approvals', 'production', 'waiting_publish', 'approved')
  );

alter table public.dovrut_concepts drop constraint if exists dovrut_concepts_work_status_social_check;
alter table public.dovrut_concepts
  add constraint dovrut_concepts_work_status_social_check
  check (
    work_status_social is null
    or work_status_social in ('planning', 'waiting_approvals', 'production', 'waiting_publish', 'approved')
  );

-- 2) Domains are managed on the messages screen, so they are no longer a fixed list
alter table public.dovrut_concepts drop constraint if exists dovrut_concepts_domain_check;

-- 3) One WhatsApp link can cover several items; every item keeps its own single-use token
alter table public.dovrut_approval_tokens
  add column if not exists batch_token text,
  add column if not exists outcome text;

create index if not exists idx_dovrut_approval_tokens_batch
  on public.dovrut_approval_tokens (batch_token)
  where batch_token is not null;

-- 4) Target audiences and domains, each with its own messages
create table if not exists public.dovrut_message_groups (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('audience', 'domain')),
  key text not null,
  label text not null,
  position integer not null default 100,
  deleted_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (kind, key)
);

insert into public.dovrut_message_groups (kind, key, label, position)
values
  ('audience', 'כללי', 'כללי', 1),
  ('audience', 'חרדים', 'חרדים', 2),
  ('audience', 'דתיים', 'דתיים', 3),
  ('audience', 'מסורתיים', 'מסורתיים', 4),
  ('domain', 'kashrut', 'כשרות', 1),
  ('domain', 'halacha', 'הלכה', 2),
  ('domain', 'reut', 'רעות', 3),
  ('domain', 'tipuch', 'טיפוח', 4),
  ('domain', 'lehaka', 'להקה', 5),
  ('domain', 'zuq', 'זו״ק', 6),
  ('domain', 'masan', 'מסע"ן', 7),
  ('domain', 'agam_hachsharot', 'אג"ם הכשרות', 8),
  ('domain', 'logistic', 'לוגיסטיקה', 9),
  ('domain', 'field', 'שדה', 10)
on conflict (kind, key) do nothing;

-- A message belongs to an audience, or to a domain only (audience is null)
alter table public.dovrut_audience_messages alter column audience drop not null;

-- 5) News results are shown on the news screen
alter table public.dovrut_news_seen
  add column if not exists source text,
  add column if not exists description text,
  add column if not exists published_at timestamptz;

create index if not exists idx_dovrut_news_seen_first_seen
  on public.dovrut_news_seen (first_seen_at desc);
