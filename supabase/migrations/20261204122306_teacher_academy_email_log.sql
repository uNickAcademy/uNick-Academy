-- Approved by Milly and applied to the live project on 2026-12-04.
--
-- Log of uNick Teacher Academy launch emails, one row per person per email.
-- Stops anyone getting the same email twice and gives each send its own
-- unsubscribe token (the existing /wypisz-sie page reads it).
-- email_campaign_log can't be reused: it requires a students row.

create table public.teacher_academy_email_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  application_id uuid not null references public.practicum_applications(id) on delete cascade,
  email text not null,
  step text not null,
  track_token uuid not null default gen_random_uuid() unique,
  error text,
  unique (application_id, step)
);

comment on table public.teacher_academy_email_log is
  'Wysyłki sekwencji startowej uNick Teacher Academy: jeden wiersz na osobę i maila.';

create index teacher_academy_email_log_step_idx
  on public.teacher_academy_email_log (step, created_at desc);

alter table public.teacher_academy_email_log enable row level security;
revoke all on table public.teacher_academy_email_log from public, anon, authenticated;
grant select on table public.teacher_academy_email_log to authenticated;
grant all on table public.teacher_academy_email_log to service_role;

create policy "Admin czyta log wysyłek Teacher Academy"
  on public.teacher_academy_email_log for select to authenticated
  using (public.current_user_role() = 'admin'::public.user_role);

-- Rollback:
-- drop table if exists public.teacher_academy_email_log;
