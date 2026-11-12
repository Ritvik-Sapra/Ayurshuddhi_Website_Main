-- Apply before deploying the web app. The functions run with caller privileges.
-- The app serves in-person slots and clears overlapping expired holds before insertion.
-- This predicate owns expiry for availability, booking caps and expired-hold cleanup.
-- Null-expiry legacy holds remain active; a hold at its expiry instant is no longer active.
create or replace function public.booking_hold_active(p_expires_at timestamptz)
returns boolean
language sql stable
set search_path = ''
as $$
  select coalesce(p_expires_at > statement_timestamp(), true);
$$;

create or replace function public.get_available_slots(p_practitioner uuid, p_service uuid, p_date date)
returns table(starts_at timestamptz, ends_at timestamptz)
language sql stable
set search_path = ''
as $$
  with svc as (
    select s.duration_minutes
    from public.services s
    join public.practitioner_services ps on ps.service_id = s.id
    join public.practitioners p on p.id = ps.practitioner_id
    where s.id = p_service and s.active and p.id = p_practitioner and p.active
      and 'in_person' = any(s.consultation_types)
  ),
  windows as (
    select
      (p_date + r.start_time) at time zone 'Asia/Kolkata' as w_start,
      (p_date + r.end_time)   at time zone 'Asia/Kolkata' as w_end
    from public.availability_rules r
    where r.practitioner_id = p_practitioner
      and r.weekday = extract(dow from p_date)::smallint
  ),
  candidates as (
    select
      s as c_start,
      s + make_interval(mins => svc.duration_minutes) as c_end
    from windows w
    cross join svc
    cross join lateral generate_series(
      w.w_start,
      w.w_end - make_interval(mins => svc.duration_minutes),
      make_interval(mins => svc.duration_minutes)
    ) s
  )
  select c.c_start, c.c_end
  from candidates c
  where c.c_start > statement_timestamp()
    and not exists (
      select 1 from public.bookings b
      where b.practitioner_id = p_practitioner
        and b.status <> 'cancelled'
        and (b.status <> 'pending_payment' or public.booking_hold_active(b.hold_expires_at))
        and tstzrange(b.starts_at, b.ends_at) && tstzrange(c.c_start, c.c_end)
    )
    and not exists (
      select 1 from public.availability_exceptions e
      where e.practitioner_id = p_practitioner
        and tstzrange(e.starts_at, e.ends_at) && tstzrange(c.c_start, c.c_end)
    )
  order by c.c_start;
$$;
