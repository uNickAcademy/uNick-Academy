create table public.teachers_academy_waitlist (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  locale text not null default 'pl' check (locale in ('pl','en'))
);
comment on table public.teachers_academy_waitlist is 'Lista oczekujących na start uNick Teachers Academy (planowany start: styczeń 2027).';

create unique index teachers_academy_waitlist_email_idx on public.teachers_academy_waitlist (lower(email));
create index teachers_academy_waitlist_created_at_idx on public.teachers_academy_waitlist (created_at desc);

alter table public.teachers_academy_waitlist enable row level security;
revoke all on table public.teachers_academy_waitlist from public, anon, authenticated;
grant select on table public.teachers_academy_waitlist to authenticated;
grant all on table public.teachers_academy_waitlist to service_role;

create policy "Tylko admin odczytuje listę oczekujących Teachers Academy" on public.teachers_academy_waitlist
  for select to authenticated using (public.current_user_role() = 'admin'::public.user_role);
