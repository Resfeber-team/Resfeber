-- =========================================================
-- 지출 v2: 사용 날짜, 영수증 항목, 비율·항목별 분배
-- (기존 데이터·정책과 호환되는 추가 변경만)
-- =========================================================

-- 실제로 돈을 쓴 날짜 (일자별 묶음·차트용). 기존 행은 기록 시각의 한국 날짜로 채운다.
alter table public.expenses add column if not exists spent_at date;
update public.expenses set spent_at = (created_at at time zone 'Asia/Seoul')::date where spent_at is null;
alter table public.expenses alter column spent_at set default ((now() at time zone 'Asia/Seoul')::date);

-- 영수증 인식 결과와 항목별 담당자 { merchant, items: [{ name, name_ko, price, qty, user_ids }] }
alter table public.expenses add column if not exists receipt jsonb;

-- 분배 방식에 비율(ratio)·항목별(itemized) 추가
alter table public.expenses drop constraint if exists expenses_split_type_check;
alter table public.expenses add constraint expenses_split_type_check
  check (split_type in ('equal', 'custom', 'ratio', 'itemized'));

-- 비율 분배일 때 각자의 몫 (예: 2:1:1). 금액은 amount 에 그대로 저장한다.
alter table public.expense_splits add column if not exists weight numeric check (weight is null or weight >= 0);

create index if not exists expenses_trip_spent_idx on public.expenses(trip_id, spent_at desc);
create index if not exists expense_splits_expense_idx on public.expense_splits(expense_id);
create index if not exists settlements_trip_created_idx on public.settlements(trip_id, created_at desc);
