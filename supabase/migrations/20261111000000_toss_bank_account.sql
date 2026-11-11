-- 토스아이디(toss.me) 서비스 종료로 토스 송금은 계좌 기반 링크로 연다.
-- 같은 여행 멤버만 읽을 수 있다 (profiles_select 정책).
alter table public.profiles add column if not exists toss_bank text;
alter table public.profiles add column if not exists toss_account text;

alter table public.profiles drop constraint if exists profiles_toss_bank_check;
alter table public.profiles add constraint profiles_toss_bank_check
  check (toss_bank is null or char_length(toss_bank) between 1 and 20);

alter table public.profiles drop constraint if exists profiles_toss_account_check;
alter table public.profiles add constraint profiles_toss_account_check
  check (toss_account is null or toss_account ~ '^[0-9]{6,20}$');

alter table public.profiles drop constraint if exists profiles_toss_pair_check;
alter table public.profiles add constraint profiles_toss_pair_check
  check ((toss_bank is null) = (toss_account is null));
