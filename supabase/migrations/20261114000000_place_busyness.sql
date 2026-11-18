-- 장소별 BestTime 혼잡도 예측 캐시 (Google place_id 기준, 모든 여행이 공유)
-- week: 월(0)~일(6) 7개 배열, 각 24칸은 06시부터 다음날 05시까지의 상대 혼잡도(0~100)
create table if not exists public.place_busyness (
  place_id text primary key check (char_length(place_id) between 1 and 300),
  venue_id text,
  week jsonb,
  failed boolean not null default false,
  fetched_at timestamptz not null default now()
);

alter table public.place_busyness enable row level security;

drop policy if exists place_busyness_select on public.place_busyness;
create policy place_busyness_select on public.place_busyness
  for select to authenticated using (true);

drop policy if exists place_busyness_insert on public.place_busyness;
create policy place_busyness_insert on public.place_busyness
  for insert to authenticated with check (true);

drop policy if exists place_busyness_update on public.place_busyness;
create policy place_busyness_update on public.place_busyness
  for update to authenticated using (true) with check (true);
