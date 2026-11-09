-- 식사 슬롯: 여행방 기본값 + 날짜별 설정
-- meal_slots_by_day: {"2026-12-12": ["lunch"], ...} — 있는 날은 기본값 대신 이 값을 쓴다
alter table public.trips
  add column if not exists meal_slots_enabled boolean not null default true,
  add column if not exists meal_slots text[] not null default array['lunch', 'dinner']::text[],
  add column if not exists meal_slots_by_day jsonb not null default '{}'::jsonb;
alter table public.trips add constraint trips_meal_slots_valid
  check (meal_slots <@ array['breakfast', 'lunch', 'dinner']::text[] and array_position(meal_slots, null) is null);
alter table public.trips add constraint trips_meal_slots_by_day_object
  check (jsonb_typeof(meal_slots_by_day) = 'object');

-- 특정 날짜에 적용되는 끼니
create or replace function public.meals_for_day(t public.trips, d date)
returns text[]
language sql
stable
as $$
  select case
    when t.meal_slots_by_day ? d::text then array(select jsonb_array_elements_text(t.meal_slots_by_day -> d::text))
    when t.meal_slots_enabled then t.meal_slots
    else '{}'::text[]
  end;
$$;

create or replace function public.ensure_meal_slots(tid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.trips;
begin
  if auth.uid() is null or not public.is_trip_member(tid) then
    raise exception 'not a member' using errcode = '42501';
  end if;
  select * into t from public.trips where id = tid;
  if not found then return; end if;

  insert into public.schedule_items (trip_id, date, time, type, order_index)
  select tid, d::date, s.slot_time, s.slot_type, s.slot_order
  from generate_series(t.start_date, t.end_date, interval '1 day') as d
  cross join (values
    ('breakfast', time '08:00', 100),
    ('lunch', time '12:00', 300),
    ('dinner', time '18:00', 500)
  ) as s(slot_type, slot_time, slot_order)
  where s.slot_type = any(public.meals_for_day(t, d::date))
  on conflict (trip_id, date, type) where type in ('breakfast', 'lunch', 'dinner') do nothing;
end;
$$;
revoke all on function public.ensure_meal_slots(uuid) from public, anon;
grant execute on function public.ensure_meal_slots(uuid) to authenticated;
