-- 토스뱅크 외화통장끼리는 휴대폰 번호로 외화(엔화 등)를 수수료 없이 보낼 수 있다.
-- 정산 화면에서 친구가 외화로 보낼 수 있게 받는 번호를 등록한다. 같은 여행 멤버만 읽을 수 있다 (profiles_select 정책).
alter table public.profiles add column if not exists tossbank_fx_phone text;

alter table public.profiles drop constraint if exists profiles_tossbank_fx_phone_check;
alter table public.profiles add constraint profiles_tossbank_fx_phone_check
  check (tossbank_fx_phone is null or tossbank_fx_phone ~ '^01[016789][0-9]{7,8}$');
