-- 식사 슬롯 설정은 여행방 멤버 누구나 바꿀 수 있다 (trips 수정은 소유자 전용이라 함수로 제공)

create or replace function public.valid_meals(meals text[])
returns boolean
language sql
immutable
as $$
  select meals is not null and meals <@ array['breakfast', 'lunch', 'dinner']::text[] and array_position(meals, null) is null;
$$;

-- 모든 날 기본값
create or replace function public.set_meal_preferences(tid uuid, enabled boolean, meals text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_trip_member(tid) then raise exception 'not a member' using errcode = '42501'; end if;
  if not public.valid_meals(meals) then raise exception 'invalid meals'; end if;
  update public.trips
     set meal_slots_enabled = enabled,
         meal_slots = (select coalesce(array_agg(distinct m order by m), '{}') from unnest(meals) m)
   where id = tid;
end;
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

revoke all on function public.set_meal_preferences(uuid, boolean, text[]) from public, anon;
grant execute on function public.set_meal_preferences(uuid, boolean, text[]) to authenticated;
revoke all on function public.set_day_meals(uuid, date, text[]) from public, anon;
grant execute on function public.set_day_meals(uuid, date, text[]) to authenticated;
