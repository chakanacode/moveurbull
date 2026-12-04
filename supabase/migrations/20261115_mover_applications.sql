-- MoveUrBull: mover registration, onboarding and application approval.
-- Run once in the Supabase SQL editor (Project -> SQL -> New query).
-- Safe to re-run: every step is guarded / idempotent.

-- 1) Application status. Added with default 'approved' so every mover that
--    ALREADY exists keeps full dashboard access, then the default flips to
--    'pending' so every NEW account starts pending review. Guarded so a
--    re-run never re-approves anyone.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'movers' and column_name = 'application_status'
  ) then
    alter table public.movers add column application_status text not null default 'approved';
    alter table public.movers alter column application_status set default 'pending';
    -- Existing movers have, in effect, completed onboarding already.
    alter table public.movers add column if not exists onboarding_completed_at timestamptz;
    update public.movers set onboarding_completed_at = coalesce(created_at, now());
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'movers_application_status_check') then
    alter table public.movers
      add constraint movers_application_status_check
      check (application_status in ('pending', 'approved', 'rejected'));
  end if;
end $$;

-- 2) Onboarding profile fields (stage 2 of sign-up).
alter table public.movers
  add column if not exists onboarding_completed_at   timestamptz,
  add column if not exists date_of_birth             date,
  add column if not exists home_address              text,
  add column if not exists moving_experience         text,
  add column if not exists previous_work_experience  text,
  add column if not exists available_days            text[] not null default '{}',
  add column if not exists has_transportation        boolean,
  add column if not exists transportation_details    text,
  add column if not exists skills                    text[] not null default '{}',
  add column if not exists emergency_contact_name    text,
  add column if not exists emergency_contact_phone   text,
  add column if not exists has_drivers_license       boolean,
  add column if not exists licenses_and_id           text,
  add column if not exists reviewed_at               timestamptz,
  add column if not exists review_note               text;

-- 3) One mover per email (case-insensitive). Supabase Auth already refuses
--    duplicate logins; this also protects the movers table itself.
create unique index if not exists movers_email_lower_unique
  on public.movers (lower(email))
  where email is not null;

-- 4) Only the server (service role: /api/mover/* and /api/admin/*) may set
--    or change application status / review fields. Anything coming from the
--    browser with the public key is forced back to its previous value, so a
--    mover can never approve themselves.
create or replace function public.movers_protect_application_status()
returns trigger
language plpgsql
as $$
begin
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.application_status := 'pending';
    new.reviewed_at := null;
    new.review_note := null;
    new.onboarding_completed_at := null;
  else
    new.application_status := old.application_status;
    new.reviewed_at := old.reviewed_at;
    new.review_note := old.review_note;
    new.onboarding_completed_at := old.onboarding_completed_at;
  end if;
  return new;
end;
$$;

drop trigger if exists movers_protect_application_status on public.movers;
create trigger movers_protect_application_status
  before insert or update on public.movers
  for each row execute function public.movers_protect_application_status();
