create table public.teacher_applications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  full_name text not null,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text,
  city text,
  experience text,
  motivation text not null,
  video_url text,
  locale text not null default 'pl' check (locale in ('pl','en')),
  status text not null default 'new' check (status in ('new','reviewing','contacted','rejected','hired'))
);
comment on table public.teacher_applications is 'Zgłoszenia nauczycieli chcących dołączyć do uNick Academy (strefa nauczyciela — formularz aplikacyjny).';

create index teacher_applications_created_at_idx on public.teacher_applications (created_at desc);
create index teacher_applications_status_idx on public.teacher_applications (status);

alter table public.teacher_applications enable row level security;
revoke all on table public.teacher_applications from public, anon, authenticated;
grant select, update on table public.teacher_applications to authenticated;
grant all on table public.teacher_applications to service_role;

create policy "Tylko admin odczytuje zgłoszenia nauczycieli" on public.teacher_applications
  for select to authenticated using (public.current_user_role() = 'admin'::public.user_role);

create policy "Tylko admin aktualizuje zgłoszenia nauczycieli" on public.teacher_applications
  for update to authenticated using (public.current_user_role() = 'admin'::public.user_role);

create trigger teacher_applications_set_updated_at before update on public.teacher_applications
  for each row execute procedure public.set_updated_at();
