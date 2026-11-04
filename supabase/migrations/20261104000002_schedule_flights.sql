-- =========================================================
-- Phase 2: 항공편, 일정
-- =========================================================

create table if not exists public.flights (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips(id) on delete cascade,
  user_id uuid references auth.users(id) default auth.uid(),
  airline text,
  flight_number text not null,
  departure_airport text not null,
  arrival_airport text not null,
  departure_time timestamptz not null,
  arrival_time timestamptz not null,
  created_at timestamptz default now()
);
create index if not exists flights_trip_idx on public.flights(trip_id);

create table if not exists public.schedule_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips(id) on delete cascade,
  date date not null,
  time time,
  marker_id uuid references public.markers(id) on delete set null,
  flight_id uuid references public.flights(id) on delete set null,
  title text,
  type text check (type in ('spot', 'flight', 'checkin', 'breakfast', 'lunch', 'dinner')) default 'spot',
  tabelog_url text,
  tabelog_score real,
  tabelog_budget text,
  order_index integer default 0
);
create index if not exists schedule_items_trip_date_idx on public.schedule_items(trip_id, date);

-- 하루에 아침/점심/저녁 슬롯은 하나씩만
create unique index if not exists schedule_items_meal_slot_uniq
  on public.schedule_items(trip_id, date, type)
  where type in ('breakfast', 'lunch', 'dinner');

-- 항공편 삭제 시 연결된 일정 항목도 함께 삭제
create or replace function public.handle_flight_deleted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.schedule_items where flight_id = old.id;
  return old;
end;
$$;

drop trigger if exists on_flight_deleted on public.flights;
create trigger on_flight_deleted
  before delete on public.flights
  for each row execute function public.handle_flight_deleted();

-- 여행 기간의 모든 날짜에 식사 슬롯(08:00/12:00/18:00) 기본 배치
create or replace function public.ensure_meal_slots(tid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t record;
begin
  if not public.is_trip_member(tid) then
    raise exception 'not a member';
  end if;
  select start_date, end_date into t from public.trips where id = tid;

  insert into public.schedule_items (trip_id, date, time, type, order_index)
  select tid, d::date, s.slot_time, s.slot_type, s.slot_order
  from generate_series(t.start_date, t.end_date, interval '1 day') as d
  cross join (values
    ('breakfast', time '08:00', 100),
    ('lunch', time '12:00', 300),
    ('dinner', time '18:00', 500)
  ) as s(slot_type, slot_time, slot_order)
  on conflict (trip_id, date, type) where type in ('breakfast', 'lunch', 'dinner') do nothing;
end;
$$;

alter table public.flights enable row level security;
alter table public.schedule_items enable row level security;

create policy "flights_select" on public.flights for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "flights_insert" on public.flights for insert to authenticated
  with check (public.is_trip_member(trip_id) and user_id = auth.uid());
create policy "flights_update" on public.flights for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_trip_member(trip_id));
create policy "flights_delete" on public.flights for delete to authenticated
  using (user_id = auth.uid());

create policy "schedule_select" on public.schedule_items for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "schedule_insert" on public.schedule_items for insert to authenticated
  with check (public.is_trip_member(trip_id));
create policy "schedule_update" on public.schedule_items for update to authenticated
  using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id));
create policy "schedule_delete" on public.schedule_items for delete to authenticated
  using (public.is_trip_member(trip_id));

alter table public.flights replica identity full;
alter table public.schedule_items replica identity full;

do $$
begin
  begin alter publication supabase_realtime add table public.flights; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.schedule_items; exception when duplicate_object then null; end;
end $$;
