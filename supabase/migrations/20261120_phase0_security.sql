-- MoveUrBull — Phase 0: lock down data + operator accounts + booking refs.
--
-- RUN ORDER: run 20261115_mover_applications.sql FIRST, then this file.
-- Run in the Supabase SQL editor. Safe to re-run.
--
-- What this does:
--  * Before: anyone with the site's public key could read every customer's
--    name, email and phone. After: only staff (the operator), approved
--    movers and the customer who booked can read jobs.
--  * Adds a `staff` table (the operator account) and helper functions.
--  * Adds booking_ref + access_token_hash to jobs (customer move links).
--
-- AFTER RUNNING: make yourself the operator — see the bottom of this file.

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'movers' and column_name = 'application_status'
  ) then
    raise exception 'Run supabase/migrations/20261115_mover_applications.sql first.';
  end if;
end $$;

-- 1) Operator / staff accounts -------------------------------------------
create table if not exists public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'operator' check (role in ('operator')),
  created_at timestamptz not null default now()
);

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.staff where user_id = auth.uid());
$$;

create or replace function public.is_approved_mover()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.movers
    where user_id = auth.uid() and application_status = 'approved'
  );
$$;

-- 2) Booking reference + secret customer-link token ------------------------
alter table public.jobs
  add column if not exists booking_ref text,
  add column if not exists access_token_hash text;

create unique index if not exists jobs_booking_ref_unique on public.jobs (booking_ref) where booking_ref is not null;
create unique index if not exists jobs_access_token_hash_unique on public.jobs (access_token_hash) where access_token_hash is not null;

-- 3) Row-level security ----------------------------------------------------
-- Drop every existing policy on these tables, then recreate a known set.
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('jobs', 'job_requests', 'job_assignments', 'job_events', 'movers', 'reviews', 'staff')
  loop
    execute format('drop policy if exists %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

alter table public.jobs            enable row level security;
alter table public.job_requests    enable row level security;
alter table public.job_assignments enable row level security;
alter table public.job_events      enable row level security;
alter table public.movers          enable row level security;
alter table public.reviews         enable row level security;
alter table public.staff           enable row level security;

-- staff: you can see your own staff row (so /admin knows you're the operator)
create policy staff_select_self on public.staff
  for select to authenticated using (user_id = auth.uid());

-- jobs
create policy jobs_staff_all on public.jobs
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy jobs_movers_read on public.jobs
  for select to authenticated using (public.is_approved_mover());
-- Customers (signed in via the /edit-move email code) see + edit their own
-- still-pending booking.
create policy jobs_customer_read on public.jobs
  for select to authenticated using (lower(email) = lower(auth.email()));
create policy jobs_customer_update_pending on public.jobs
  for update to authenticated
  using (lower(email) = lower(auth.email()) and status = 'pending')
  with check (lower(email) = lower(auth.email()) and status = 'pending');
-- NOTE: no insert policy for the public — bookings go through /api/book.

-- job_requests: movers manage their own; operator sees all
create policy job_requests_staff_all on public.job_requests
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy job_requests_mover_own on public.job_requests
  for all to authenticated
  using (mover_id = auth.uid() and public.is_approved_mover())
  with check (mover_id = auth.uid() and public.is_approved_mover());

-- job_assignments: operator manages; movers read their own.
-- (Movers can still update their own tracking for now — Phase 2 moves the
--  timer to the operator only and removes this.)
create policy job_assignments_staff_all on public.job_assignments
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy job_assignments_mover_read on public.job_assignments
  for select to authenticated using (mover_id = auth.uid());
create policy job_assignments_mover_update on public.job_assignments
  for update to authenticated using (mover_id = auth.uid()) with check (mover_id = auth.uid());

-- job_events (activity log): operator only
create policy job_events_staff_all on public.job_events
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- movers: own profile; operator sees all
create policy movers_staff_all on public.movers
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy movers_self_read on public.movers
  for select to authenticated using (user_id = auth.uid());
create policy movers_self_update on public.movers
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- reviews: public testimonials, read-only for everyone
create policy reviews_public_read on public.reviews
  for select to anon, authenticated using (true);

-- 4) Make yourself the operator -------------------------------------------
-- a) Supabase dashboard -> Authentication -> Users -> "Add user"
--    (email + password, tick "Auto confirm"). Use an email you DON'T use
--    as a mover.
-- b) Then run (with that email):
--
--   insert into public.staff (user_id)
--   select id from auth.users where email = 'you@example.com'
--   on conflict do nothing;
