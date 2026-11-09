-- 1) 식사 슬롯 날짜별 설정
-- meal_slots_by_day: {"2026-12-12": ["lunch"], ...} — 있는 날은 기본값 대신 이 값을 쓴다
alter table public.trips add column if not exists meal_slots_by_day jsonb not null default '{}'::jsonb;
do $$ begin
  alter table public.trips add constraint trips_meal_slots_by_day_object check (jsonb_typeof(meal_slots_by_day) = 'object');
exception when duplicate_object then null; end $$;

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

create or replace function public.valid_meals(meals text[])
returns boolean
language sql
immutable
as $$
  select meals is not null and meals <@ array['breakfast', 'lunch', 'dinner']::text[] and array_position(meals, null) is null;
$$;

-- 하루만 다르게 (meals 가 null 이면 기본값으로 되돌림)
create or replace function public.set_day_meals(tid uuid, day date, meals text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_trip_member(tid) then raise exception 'not a member' using errcode = '42501'; end if;
  if meals is not null and not public.valid_meals(meals) then raise exception 'invalid meals'; end if;
  update public.trips
     set meal_slots_by_day = case
           when meals is null then meal_slots_by_day - day::text
           else jsonb_set(meal_slots_by_day, array[day::text], to_jsonb((select coalesce(array_agg(distinct m order by m), '{}') from unnest(meals) m)))
         end
   where id = tid and day between start_date and end_date;
  if not found then raise exception 'day out of range'; end if;
end;
$$;
revoke all on function public.set_day_meals(uuid, date, text[]) from public, anon;
grant execute on function public.set_day_meals(uuid, date, text[]) to authenticated;

-- 2) 일정 종류: 숙소 체크아웃, 항공 탑승 수속·도착
alter table public.schedule_items drop constraint if exists schedule_items_type_check;
alter table public.schedule_items add constraint schedule_items_type_check
  check (type in ('spot', 'flight', 'checkin', 'checkout', 'flight_checkin', 'flight_arrival', 'breakfast', 'lunch', 'dinner'));
