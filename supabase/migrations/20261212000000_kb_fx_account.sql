-- KB국민은행 외화통장 계좌번호. 정산 때 친구가 KB스타뱅킹에서 외화(엔화 등)로 바로 보낼 수 있게 등록한다.
-- 같은 여행 멤버만 읽을 수 있다 (profiles_select 정책).
alter table public.profiles add column if not exists kb_fx_account text;

alter table public.profiles drop constraint if exists profiles_kb_fx_account_check;
alter table public.profiles add constraint profiles_kb_fx_account_check
  check (kb_fx_account is null or kb_fx_account ~ '^[0-9]{6,20}$');
