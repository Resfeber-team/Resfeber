-- 식사 슬롯 설정은 여행방 멤버 누구나 바꿀 수 있게 한다 (trips 수정 권한은 소유자 전용이라 함수로 제공)
create or replace function public.set_meal_preferences(tid uuid, enabled boolean, meals text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_trip_member(tid) then
    raise exception 'not a member';
  end if;
  if meals is null or not (meals <@ array['breakfast', 'lunch', 'dinner']::text[]) or array_position(meals, null) is not null then
    raise exception 'invalid meals';
  end if;
  update public.trips
     set meal_slots_enabled = enabled,
         meal_slots = (select coalesce(array_agg(distinct m order by m), '{}') from unnest(meals) m)
   where id = tid;
end;
$$;

revoke all on function public.set_meal_preferences(uuid, boolean, text[]) from public, anon;
grant execute on function public.set_meal_preferences(uuid, boolean, text[]) to authenticated;
