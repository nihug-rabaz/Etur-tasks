-- Prep day: weapon test, score only (like מקראות ישראל). Nullable; existing rows stay empty.
alter table public.agam_preparation_day_evaluations
  add column if not exists weapon_score real;
