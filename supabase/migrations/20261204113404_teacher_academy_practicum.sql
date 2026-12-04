-- uNick Teacher Academy (The Shameless English Teacher): practicum, mentors
-- and the price ladder.
--
-- Approved by Milly on 2026-12-04 and applied to the live project then.
--
-- Four new tables, nothing existing is altered:
--   1. practicum_applications  one row per person applying for the practicum
--   2. mentor_assignments      which of our teachers mentors which trainee
--   3. practicum_placements    a trainee matched with a practice student
--   4. teacher_price_ladder    a graduate's rate history ("+20% every 5 clients")
--
-- Permissions follow the existing pattern (winter_week_registrations,
-- admin_notifications): public forms and the checkout write with the service
-- key, admin and reception read and update in the panel. Trainees see only
-- their own rows, mentors see only the trainees assigned to them.
--
-- Links to enrollments and purchases are nullable on purpose. Both tables are
-- empty today and are shaped for lessons (purchases.type only allows
-- trial/single_lesson/package/monthly and both require a students row), so how
-- a guide purchase is recorded is a separate decision. These tables do not
-- block either answer.

-- ── 1. practicum_applications ───────────────────────────────────────────────

create sequence if not exists public.practicum_application_seq;

create table public.practicum_applications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Short number for emails and the admin panel, e.g. TA-0001.
  reference text not null unique
    default 'TA-' || lpad(nextval('public.practicum_application_seq')::text, 4, '0'),

  -- Who applied. The guide is gated behind a login, so a buyer has a profile.
  profile_id uuid references public.profiles(id) on delete set null,
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text not null check (char_length(email) between 3 and 254),
  phone text,

  -- Links back to the existing funnel and payment flow.
  lead_id uuid references public.leads(id) on delete set null,
  purchase_id uuid references public.purchases(id) on delete set null,
  enrollment_id uuid references public.enrollments(id) on delete set null,

  -- Which package they bought and which intake they are in (e.g. '2026-10-beta', '2027-01').
  tier text check (tier in ('beta', 'basic', 'full', 'mentored')),
  intake text not null,
  heard_from text,

  status text not null default 'applied'
    check (status in ('applied', 'accepted', 'matched', 'active', 'graduated', 'withdrawn', 'rejected')),
  status_changed_at timestamptz not null default now(),
  graduated_at timestamptz,

  -- The practicum agreement (unpaid practice, testimonial commitment),
  -- captured through the existing consent tables.
  consent_acceptance_id uuid references public.consent_acceptances(id) on delete set null,

  notes text,

  check (status <> 'graduated' or graduated_at is not null)
);

comment on table public.practicum_applications is
  'Zgłoszenia na praktyki uNick Teacher Academy. Status zmienia człowiek w panelu admina.';

-- One open application per person per intake.
create unique index practicum_applications_one_open_per_intake
  on public.practicum_applications (lower(email), intake)
  where status not in ('withdrawn', 'rejected');
create index practicum_applications_status_idx
  on public.practicum_applications (status, created_at desc);
create index practicum_applications_profile_idx
  on public.practicum_applications (profile_id);

create trigger practicum_applications_set_updated_at
  before update on public.practicum_applications
  for each row execute procedure public.set_updated_at();

-- ── 2. mentor_assignments ───────────────────────────────────────────────────

create table public.mentor_assignments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  mentor_teacher_id uuid not null references public.teachers(id),
  application_id uuid not null references public.practicum_applications(id) on delete cascade,

  status text not null default 'active' check (status in ('active', 'ended')),
  starts_on date not null default current_date,
  ends_on date,
  assigned_by uuid references public.profiles(id) on delete set null,
  notes text,

  check (ends_on is null or ends_on >= starts_on),
  check (status <> 'ended' or ends_on is not null)
);

comment on table public.mentor_assignments is
  'Kto z naszych nauczycieli jest mentorem którego praktykanta. Grupy do 6 osób, maksymalnie 8.';

-- A trainee has at most one active mentor at a time.
create unique index mentor_assignments_one_active_per_trainee
  on public.mentor_assignments (application_id) where status = 'active';
create index mentor_assignments_mentor_idx
  on public.mentor_assignments (mentor_teacher_id) where status = 'active';

create trigger mentor_assignments_set_updated_at
  before update on public.mentor_assignments
  for each row execute procedure public.set_updated_at();

-- Hard stop at 8 active trainees per mentor ("6, 8 at a push").
create or replace function public.mentor_assignments_check_load()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'active' and (
    select count(*) from public.mentor_assignments
    where mentor_teacher_id = new.mentor_teacher_id and status = 'active' and id <> new.id
  ) >= 8 then
    raise exception 'Mentor already has 8 active trainees';
  end if;
  return new;
end;
$$;

create trigger mentor_assignments_check_load
  before insert or update of status, mentor_teacher_id on public.mentor_assignments
  for each row execute procedure public.mentor_assignments_check_load();

-- Current load per mentor, for the admin view.
create view public.mentor_load with (security_invoker = true) as
  select t.id as mentor_teacher_id,
         p.full_name,
         count(ma.id) filter (where ma.status = 'active') as active_trainees
  from public.teachers t
  join public.profiles p on p.id = t.profile_id
  left join public.mentor_assignments ma on ma.mentor_teacher_id = t.id
  where t.is_active
  group by t.id, p.full_name;

-- ── 3. practicum_placements ─────────────────────────────────────────────────

create table public.practicum_placements (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  application_id uuid not null references public.practicum_applications(id) on delete cascade,
  mentor_assignment_id uuid references public.mentor_assignments(id) on delete set null,

  -- The practice student: an existing student, a lead from the trial lesson
  -- flow, or just a name when neither exists yet.
  student_id uuid references public.students(id) on delete set null,
  lead_id uuid references public.leads(id) on delete set null,
  practice_student_name text,

  status text not null default 'planned'
    check (status in ('planned', 'active', 'completed', 'cancelled')),
  starts_on date,
  ends_on date,

  -- "Teach at least five well" and the testimonial commitment.
  lessons_completed smallint not null default 0 check (lessons_completed >= 0),
  testimonial_received_at timestamptz,
  testimonial_url text,
  mentor_feedback text,

  check (student_id is not null or lead_id is not null or practice_student_name is not null),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

comment on table public.practicum_placements is
  'Dopasowanie praktykanta do ucznia na lekcje próbne pod opieką mentora.';

create index practicum_placements_application_idx
  on public.practicum_placements (application_id);
create index practicum_placements_status_idx
  on public.practicum_placements (status, starts_on);

create trigger practicum_placements_set_updated_at
  before update on public.practicum_placements
  for each row execute procedure public.set_updated_at();

-- ── 4. teacher_price_ladder ─────────────────────────────────────────────────

-- One row per rung. The current rung has ended_at null; older rungs stay as history.
create table public.teacher_price_ladder (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  application_id uuid not null references public.practicum_applications(id) on delete cascade,
  -- Filled in if the graduate joins the uNick roster.
  teacher_id uuid references public.teachers(id) on delete set null,

  step smallint not null check (step >= 1),
  rate numeric(10,2) not null check (rate > 0),
  currency text not null default 'pln' check (currency in ('pln', 'eur')),
  lesson_minutes smallint not null default 60 check (lesson_minutes in (30, 45, 60, 90)),
  paying_clients smallint not null default 0 check (paying_clients >= 0),

  -- The ladder rule: after 5 paying clients, raise by about 20%.
  suggested_next_rate numeric(10,2) generated always as (round(rate * 1.20, 2)) stored,

  started_at timestamptz not null default now(),
  ended_at timestamptz,

  unique (application_id, step),
  check (ended_at is null or ended_at >= started_at)
);

comment on table public.teacher_price_ladder is
  'Drabinka cenowa absolwenta: stawka i liczba płacących klientów; co 5 klientów podwyżka ok. 20%.';

create unique index teacher_price_ladder_one_current
  on public.teacher_price_ladder (application_id) where ended_at is null;

create trigger teacher_price_ladder_set_updated_at
  before update on public.teacher_price_ladder
  for each row execute procedure public.set_updated_at();

-- ── 5. Permissions ──────────────────────────────────────────────────────────

alter table public.practicum_applications enable row level security;
alter table public.mentor_assignments enable row level security;
alter table public.practicum_placements enable row level security;
alter table public.teacher_price_ladder enable row level security;

revoke all on table public.practicum_applications, public.mentor_assignments,
  public.practicum_placements, public.teacher_price_ladder, public.mentor_load
  from public, anon, authenticated;

grant select, update on table public.practicum_applications, public.mentor_assignments,
  public.practicum_placements, public.teacher_price_ladder to authenticated;
grant insert on table public.mentor_assignments, public.practicum_placements,
  public.teacher_price_ladder to authenticated;
grant select on public.mentor_load to authenticated;
grant all on table public.practicum_applications, public.mentor_assignments,
  public.practicum_placements, public.teacher_price_ladder, public.mentor_load to service_role;
grant usage on sequence public.practicum_application_seq to service_role;

revoke all on function public.mentor_assignments_check_load() from public, anon, authenticated;

-- Admin and reception: full view and edits in the panel. Applications
-- themselves are created only by the service key (public form / checkout).
create policy "Admin i recepcja czytają zgłoszenia na praktyki"
  on public.practicum_applications for select to authenticated
  using (public.current_user_role() in ('admin', 'reception'));
create policy "Admin i recepcja zmieniają zgłoszenia na praktyki"
  on public.practicum_applications for update to authenticated
  using (public.current_user_role() in ('admin', 'reception'))
  with check (public.current_user_role() in ('admin', 'reception'));

create policy "Admin i recepcja zarządzają mentorami"
  on public.mentor_assignments for all to authenticated
  using (public.current_user_role() in ('admin', 'reception'))
  with check (public.current_user_role() in ('admin', 'reception'));

create policy "Admin i recepcja zarządzają praktykami"
  on public.practicum_placements for all to authenticated
  using (public.current_user_role() in ('admin', 'reception'))
  with check (public.current_user_role() in ('admin', 'reception'));

create policy "Admin i recepcja zarządzają drabinką cen"
  on public.teacher_price_ladder for all to authenticated
  using (public.current_user_role() in ('admin', 'reception'))
  with check (public.current_user_role() in ('admin', 'reception'));

-- Trainee: read only, own rows (for the phase 2 teacher dashboard).
create policy "Praktykant widzi swoje zgłoszenie"
  on public.practicum_applications for select to authenticated
  using (profile_id = auth.uid());
create policy "Praktykant widzi swojego mentora"
  on public.mentor_assignments for select to authenticated
  using (application_id in (select id from public.practicum_applications where profile_id = auth.uid()));
create policy "Praktykant widzi swoje praktyki"
  on public.practicum_placements for select to authenticated
  using (application_id in (select id from public.practicum_applications where profile_id = auth.uid()));
create policy "Absolwent widzi swoją drabinkę cen"
  on public.teacher_price_ladder for select to authenticated
  using (application_id in (select id from public.practicum_applications where profile_id = auth.uid()));

-- Mentor: reads their own trainees and records lesson counts and feedback.
create policy "Mentor widzi swoje przydziały"
  on public.mentor_assignments for select to authenticated
  using (mentor_teacher_id in (select id from public.teachers where profile_id = auth.uid()));
create policy "Mentor widzi zgłoszenia swoich praktykantów"
  on public.practicum_applications for select to authenticated
  using (id in (
    select ma.application_id from public.mentor_assignments ma
    join public.teachers t on t.id = ma.mentor_teacher_id
    where t.profile_id = auth.uid()));
create policy "Mentor prowadzi praktyki swoich praktykantów"
  on public.practicum_placements for select to authenticated
  using (mentor_assignment_id in (
    select ma.id from public.mentor_assignments ma
    join public.teachers t on t.id = ma.mentor_teacher_id
    where t.profile_id = auth.uid()));
create policy "Mentor uzupełnia praktyki swoich praktykantów"
  on public.practicum_placements for update to authenticated
  using (mentor_assignment_id in (
    select ma.id from public.mentor_assignments ma
    join public.teachers t on t.id = ma.mentor_teacher_id
    where t.profile_id = auth.uid()))
  with check (mentor_assignment_id in (
    select ma.id from public.mentor_assignments ma
    join public.teachers t on t.id = ma.mentor_teacher_id
    where t.profile_id = auth.uid()));

-- ── Rollback (run only if this needs to be undone; tables start empty) ─────
-- drop view if exists public.mentor_load;
-- drop table if exists public.teacher_price_ladder, public.practicum_placements,
--   public.mentor_assignments, public.practicum_applications;
-- drop function if exists public.mentor_assignments_check_load();
-- drop sequence if exists public.practicum_application_seq;
