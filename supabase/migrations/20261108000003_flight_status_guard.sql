-- =========================================================
-- 운항 상태 저장 검증
-- - 형식이 맞지 않는 status_json 은 거부
-- - 조회 도중 항공편이 수정됐으면(편명·출발 시각 변경) 저장하지 않음
-- =========================================================

drop function if exists public.save_flight_status(uuid, jsonb);

-- 문자열 또는 null (키가 없어도 허용), 최대 길이 제한
create or replace function public.flight_status_text_ok(v jsonb, max_len int default 64)
returns boolean
language sql
immutable
as $$
  select v is null
      or jsonb_typeof(v) = 'null'
      or (jsonb_typeof(v) = 'string' and length(v #>> '{}') <= max_len);
$$;

create or replace function public.flight_status_time_ok(v jsonb)
returns boolean
language sql
immutable
as $$
  select v is null
      or jsonb_typeof(v) = 'null'
      or (jsonb_typeof(v) = 'string'
          and (v #>> '{}') ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$');
$$;

create or replace function public.flight_status_endpoint_ok(e jsonb, with_baggage boolean)
returns boolean
language sql
immutable
as $$
  select jsonb_typeof(e) = 'object'
     and public.flight_status_text_ok(e -> 'iata', 8)
     and public.flight_status_text_ok(e -> 'airport', 120)
     and public.flight_status_text_ok(e -> 'timezone', 64)
     and public.flight_status_text_ok(e -> 'terminal', 16)
     and public.flight_status_text_ok(e -> 'gate', 16)
     and (e -> 'delay' is null or jsonb_typeof(e -> 'delay') in ('null', 'number'))
     and public.flight_status_time_ok(e -> 'scheduled')
     and public.flight_status_time_ok(e -> 'estimated')
     and public.flight_status_time_ok(e -> 'actual')
     and (not with_baggage or public.flight_status_text_ok(e -> 'baggage', 16));
$$;

create or replace function public.is_valid_flight_status(s jsonb)
returns boolean
language sql
immutable
as $$
  select s is not null
     and jsonb_typeof(s) = 'object'
     and pg_column_size(s) <= 8192
     and jsonb_typeof(s -> 'status') = 'string'
     and (s ->> 'status') in ('scheduled', 'active', 'landed', 'cancelled', 'incident', 'diverted', 'unknown')
     and public.flight_status_text_ok(s -> 'airline', 120)
     and public.flight_status_text_ok(s -> 'flight_date', 10)
     and public.flight_status_text_ok(s -> 'prev_gate', 16)
     and public.flight_status_time_ok(s -> 'gate_changed_at')
     and public.flight_status_endpoint_ok(s -> 'departure', false)
     and public.flight_status_endpoint_ok(s -> 'arrival', true);
$$;

-- s 가 null 이면 기존 상태는 두고 조회 시각만 갱신한다.
-- 반환값: 저장했으면 true, 항공편이 그 사이 바뀌었으면 false
create or replace function public.save_flight_status(
  fid uuid,
  s jsonb,
  expected_flight text,
  expected_departure timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  tid uuid;
begin
  select trip_id into tid from public.flights where id = fid;
  if tid is null or not public.is_trip_member(tid) then
    raise exception 'not a member';
  end if;
  if s is not null and not public.is_valid_flight_status(s) then
    raise exception 'invalid flight status';
  end if;
  update public.flights
     set status_json = coalesce(s, status_json),
         status_checked_at = now()
   where id = fid
     and flight_number = expected_flight
     and departure_time = expected_departure;
  return found;
end;
$$;

revoke all on function public.save_flight_status(uuid, jsonb, text, timestamptz) from public, anon;
grant execute on function public.save_flight_status(uuid, jsonb, text, timestamptz) to authenticated;

-- 본인 항공편 직접 수정 경로로도 잘못된 상태가 들어가지 않게 (기존 행은 검사하지 않음)
do $$
begin
  alter table public.flights
    add constraint flights_status_json_check
    check (status_json is null or public.is_valid_flight_status(status_json)) not valid;
exception when duplicate_object then null;
end $$;
