-- 기존 여행방 RLS: 소유자만 설정 변경, 멤버는 조회 가능.
alter table public.trips
  add column if not exists meal_slots_enabled boolean not null default true,
  add column if not exists meal_slots text[] not null default array['lunch', 'dinner']::text[];
alter table public.trips add constraint trips_meal_slots_valid
  check (meal_slots <@ array['breakfast', 'lunch', 'dinner']::text[] and array_position(meal_slots, null) is null);

create or replace function public.ensure_meal_slots(tid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t record;
begin
  if auth.uid() is null or not public.is_trip_member(tid) then
    raise exception 'not a member' using errcode = '42501';
  end if;
  select start_date, end_date, meal_slots_enabled, meal_slots into t
  from public.trips where id = tid;
  if not found or not t.meal_slots_enabled then return; end if;

  insert into public.schedule_items (trip_id, date, time, type, order_index)
  select tid, d::date, s.slot_time, s.slot_type, s.slot_order
  from generate_series(t.start_date, t.end_date, interval '1 day') as d
  cross join (values
    ('breakfast', time '08:00', 100),
    ('lunch', time '12:00', 300),
    ('dinner', time '18:00', 500)
  ) as s(slot_type, slot_time, slot_order)
  where s.slot_type = any(t.meal_slots)
  on conflict (trip_id, date, type) where type in ('breakfast', 'lunch', 'dinner') do nothing;
end;
$$;
revoke all on function public.ensure_meal_slots(uuid) from public, anon;
grant execute on function public.ensure_meal_slots(uuid) to authenticated;
