-- UI와 직접 API 요청에 같은 금액 상한을 적용한다.
alter table public.trip_budgets add constraint trip_budgets_amount_max check(amount <= 1000000000000);
alter table public.budget_contributions add constraint budget_contributions_amount_max check(amount <= 1000000000000);
