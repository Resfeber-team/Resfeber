create table public.trip_budgets (
  trip_id uuid primary key references public.trips(id) on delete cascade,
  amount numeric not null check (amount > 0 and amount::text not in ('NaN','Infinity','-Infinity')),
  currency text not null check (currency in ('KRW','JPY','USD','EUR','TWD','THB','VND','CNY','HKD','SGD','GBP')),
  updated_by uuid not null default auth.uid() references auth.users(id),
  updated_at timestamptz not null default now()
);
create table public.budget_contributions (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  paid_by uuid not null references auth.users(id),
  payer_name text not null,
  amount numeric not null check (amount > 0 and amount::text not in ('NaN','Infinity','-Infinity')),
  currency text not null check (currency in ('KRW','JPY','USD','EUR','TWD','THB','VND','CNY','HKD','SGD','GBP')),
  paid_at date not null default current_date,
  note text check (length(note)<=200),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create index budget_contributions_trip_idx on public.budget_contributions(trip_id,paid_at desc);
alter table public.trip_budgets enable row level security;
alter table public.budget_contributions enable row level security;
create policy "budget_read" on public.trip_budgets for select to authenticated using(public.is_trip_member(trip_id));
create policy "budget_insert" on public.trip_budgets for insert to authenticated with check(public.is_trip_member(trip_id) and updated_by=auth.uid());
create policy "budget_update" on public.trip_budgets for update to authenticated using(public.is_trip_member(trip_id)) with check(public.is_trip_member(trip_id) and updated_by=auth.uid());
create policy "contribution_read" on public.budget_contributions for select to authenticated using(public.is_trip_member(trip_id));
create policy "contribution_insert" on public.budget_contributions for insert to authenticated with check(public.is_trip_member(trip_id) and created_by=auth.uid() and exists(select 1 from public.trip_members m where m.trip_id=budget_contributions.trip_id and m.user_id=paid_by));
create policy "contribution_delete" on public.budget_contributions for delete to authenticated using(public.is_trip_member(trip_id) and (created_by=auth.uid() or public.is_trip_owner(trip_id)));
create or replace function public.capture_budget_payer()
returns trigger language plpgsql security invoker set search_path=public as $$
begin
  select coalesce(display_name,'여행 멤버') into new.payer_name from public.profiles where id=new.paid_by;
  if new.payer_name is null then raise exception 'invalid payer'; end if;
  return new;
end;
$$;
create trigger capture_budget_payer before insert on public.budget_contributions for each row execute function public.capture_budget_payer();
revoke all on function public.capture_budget_payer() from public,anon,authenticated;
alter table public.trip_budgets replica identity full;
alter table public.budget_contributions replica identity full;
alter publication supabase_realtime add table public.trip_budgets, public.budget_contributions;
