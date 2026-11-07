-- =========================================================
-- 탑승권 정보와 운항 상태 캐시
-- =========================================================

alter table public.flights
  add column if not exists passenger_name text,
  add column if not exists booking_ref text,
  add column if not exists seat text,
  add column if not exists cabin text,
  add column if not exists barcode_text text,
  add column if not exists barcode_format text,
  add column if not exists status_json jsonb,
  add column if not exists status_checked_at timestamptz;

do $$
begin
  alter table public.flights
    add constraint flights_barcode_format_check
    check (barcode_format is null or barcode_format in ('pdf417', 'aztec', 'qrcode', 'datamatrix'));
exception when duplicate_object then null;
end $$;

-- 항공편 수정은 본인만 가능하므로, 운항 상태 캐시는 여행 멤버 누구나 저장할 수 있게 별도 함수로 연다.
-- s 가 null 이면 기존 상태는 두고 조회 시각만 갱신한다.
create or replace function public.save_flight_status(fid uuid, s jsonb)
returns void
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
  update public.flights
     set status_json = coalesce(s, status_json),
         status_checked_at = now()
   where id = fid;
end;
$$;

revoke all on function public.save_flight_status(uuid, jsonb) from public, anon;
grant execute on function public.save_flight_status(uuid, jsonb) to authenticated;
