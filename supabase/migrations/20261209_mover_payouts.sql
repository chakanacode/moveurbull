-- MoveUrBull: record mover payouts (Stripe or paid outside Stripe).
--
-- RUN AFTER 20261120_phase0_security.sql. Run in the Supabase SQL editor.
-- Safe to re-run. All-or-nothing: if any step fails, nothing changes.
--
-- What this does:
--  * Adds payout columns to job_assignments: how much was paid, how
--    (stripe / manual), when, and the Stripe transfer id.
--  * Movers can still update their own assignment (en route, started,
--    finished), but can no longer touch the payout record or mark
--    themselves "paid_out". Only the operator (/admin) and the server can.

begin;

alter table public.job_assignments
  add column if not exists payout_cents       integer,
  add column if not exists payout_method      text,
  add column if not exists paid_out_at        timestamptz,
  add column if not exists stripe_transfer_id text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'job_assignments_payout_method_check') then
    alter table public.job_assignments
      add constraint job_assignments_payout_method_check
      check (payout_method in ('stripe', 'manual'));
  end if;
end $$;

create unique index if not exists job_assignments_stripe_transfer_unique
  on public.job_assignments (stripe_transfer_id)
  where stripe_transfer_id is not null;

-- Browser requests run as `authenticated`; the server runs as
-- `service_role` and the SQL editor as `postgres`, which pass through.
create or replace function public.job_assignments_protect_payout()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('authenticated', 'anon') or public.is_staff() then
    return new;
  end if;
  new.payout_cents       := old.payout_cents;
  new.payout_method      := old.payout_method;
  new.paid_out_at        := old.paid_out_at;
  new.stripe_transfer_id := old.stripe_transfer_id;
  if old.tracking_status = 'paid_out' or new.tracking_status = 'paid_out' then
    new.tracking_status := old.tracking_status;
  end if;
  return new;
end;
$$;

drop trigger if exists job_assignments_protect_payout on public.job_assignments;
create trigger job_assignments_protect_payout
  before update on public.job_assignments
  for each row execute function public.job_assignments_protect_payout();

notify pgrst, 'reload schema';

commit;
