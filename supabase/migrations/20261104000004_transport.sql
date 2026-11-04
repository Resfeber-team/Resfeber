-- =========================================================
-- Phase 4: 교통비 에이전트 결과
-- =========================================================

create table if not exists public.transport_summaries (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips(id) on delete cascade,
  date date not null,
  route_json jsonb,
  total_cost integer,
  currency text default 'JPY',
  created_at timestamptz default now()
);
create unique index if not exists transport_summaries_trip_date_uniq on public.transport_summaries(trip_id, date);

alter table public.transport_summaries enable row level security;

create policy "transport_select" on public.transport_summaries for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "transport_insert" on public.transport_summaries for insert to authenticated
  with check (public.is_trip_member(trip_id));
create policy "transport_update" on public.transport_summaries for update to authenticated
  using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id));
create policy "transport_delete" on public.transport_summaries for delete to authenticated
  using (public.is_trip_member(trip_id));

alter table public.transport_summaries replica identity full;
do $$
begin
  begin alter publication supabase_realtime add table public.transport_summaries; exception when duplicate_object then null; end;
end $$;
