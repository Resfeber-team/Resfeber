-- =========================================================
-- Phase 3: 지출·정산, 투표, 체크리스트
-- =========================================================

-- 송금 딥링크용 결제 정보
alter table public.profiles add column if not exists toss_id text;
alter table public.profiles add column if not exists kakaopay_code text;

-- ---------- expenses ----------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips(id) on delete cascade,
  paid_by uuid references auth.users(id),
  amount numeric not null check (amount >= 0),
  currency text default 'JPY',
  amount_krw numeric,
  category text check (category in ('food', 'transport', 'ticket', 'shopping', 'other')) default 'other',
  description text,
  marker_id uuid references public.markers(id) on delete set null,
  split_type text check (split_type in ('equal', 'custom')) default 'equal',
  created_at timestamptz default now(),
  created_by uuid references auth.users(id) default auth.uid()
);
create index if not exists expenses_trip_idx on public.expenses(trip_id);

create table if not exists public.expense_splits (
  expense_id uuid references public.expenses(id) on delete cascade,
  user_id uuid references auth.users(id),
  amount numeric not null,
  settled boolean default false,
  primary key (expense_id, user_id)
);

-- 완료된 송금 기록 (정산 잔액 상쇄)
create table if not exists public.settlements (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips(id) on delete cascade,
  from_user uuid references auth.users(id),
  to_user uuid references auth.users(id),
  amount_krw numeric not null check (amount_krw > 0),
  created_at timestamptz default now(),
  created_by uuid references auth.users(id) default auth.uid()
);
create index if not exists settlements_trip_idx on public.settlements(trip_id);

-- ---------- polls ----------
create table if not exists public.polls (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips(id) on delete cascade,
  created_by uuid references auth.users(id) default auth.uid(),
  question text not null,
  type text check (type in ('single', 'multiple')) default 'single',
  deadline timestamptz,
  closed boolean default false,
  created_at timestamptz default now(),
  schedule_item_id uuid references public.schedule_items(id) on delete set null
);
create index if not exists polls_trip_idx on public.polls(trip_id);

create table if not exists public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid references public.polls(id) on delete cascade,
  marker_id uuid references public.markers(id) on delete set null,
  label text not null,
  created_at timestamptz default now()
);
create index if not exists poll_options_poll_idx on public.poll_options(poll_id);

create table if not exists public.poll_votes (
  poll_option_id uuid references public.poll_options(id) on delete cascade,
  user_id uuid references auth.users(id) default auth.uid(),
  created_at timestamptz default now(),
  primary key (poll_option_id, user_id)
);

-- ---------- checklists ----------
create table if not exists public.checklists (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips(id) on delete cascade,
  user_id uuid references auth.users(id), -- null = 공용
  title text not null,
  created_at timestamptz default now()
);
create index if not exists checklists_trip_idx on public.checklists(trip_id);

create table if not exists public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  checklist_id uuid references public.checklists(id) on delete cascade,
  content text not null,
  checked boolean default false,
  checked_by uuid references auth.users(id),
  order_index integer default 0
);
create index if not exists checklist_items_list_idx on public.checklist_items(checklist_id);

-- ---------- 권한 헬퍼 ----------
create or replace function public.expense_trip_id(eid uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select trip_id from public.expenses where id = eid;
$$;

create or replace function public.poll_trip_id(pid uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select trip_id from public.polls where id = pid;
$$;

create or replace function public.option_poll_open(oid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.poll_options o join public.polls p on p.id = o.poll_id
    where o.id = oid and not p.closed and (p.deadline is null or p.deadline > now())
      and public.is_trip_member(p.trip_id)
  );
$$;

create or replace function public.option_trip_id(oid uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select p.trip_id from public.poll_options o join public.polls p on p.id = o.poll_id where o.id = oid;
$$;

create or replace function public.can_access_checklist(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.checklists c
    where c.id = cid and public.is_trip_member(c.trip_id) and (c.user_id is null or c.user_id = auth.uid())
  );
$$;

-- 단일 선택 투표: 기존 표를 지우고 새로 투표
create or replace function public.cast_vote(oid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  p record;
begin
  if not public.option_poll_open(oid) then
    raise exception 'poll is closed';
  end if;
  select pl.* into p from public.polls pl join public.poll_options o on o.poll_id = pl.id where o.id = oid;
  if p.type = 'single' then
    delete from public.poll_votes v
    using public.poll_options o
    where v.poll_option_id = o.id and o.poll_id = p.id and v.user_id = auth.uid();
    insert into public.poll_votes (poll_option_id, user_id) values (oid, auth.uid());
  else
    if exists (select 1 from public.poll_votes where poll_option_id = oid and user_id = auth.uid()) then
      delete from public.poll_votes where poll_option_id = oid and user_id = auth.uid();
    else
      insert into public.poll_votes (poll_option_id, user_id) values (oid, auth.uid());
    end if;
  end if;
end;
$$;

-- ---------- RLS ----------
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;
alter table public.settlements enable row level security;
alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;
alter table public.checklists enable row level security;
alter table public.checklist_items enable row level security;

create policy "expenses_all" on public.expenses for all to authenticated
  using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id));
create policy "splits_all" on public.expense_splits for all to authenticated
  using (public.is_trip_member(public.expense_trip_id(expense_id)))
  with check (public.is_trip_member(public.expense_trip_id(expense_id)));
create policy "settlements_select" on public.settlements for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "settlements_insert" on public.settlements for insert to authenticated
  with check (public.is_trip_member(trip_id) and (from_user = auth.uid() or to_user = auth.uid()));
create policy "settlements_delete" on public.settlements for delete to authenticated
  using (from_user = auth.uid() or to_user = auth.uid());

create policy "polls_select" on public.polls for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "polls_insert" on public.polls for insert to authenticated
  with check (public.is_trip_member(trip_id) and created_by = auth.uid());
create policy "polls_update" on public.polls for update to authenticated
  using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id));
create policy "polls_delete" on public.polls for delete to authenticated
  using (created_by = auth.uid());

create policy "options_select" on public.poll_options for select to authenticated
  using (public.is_trip_member(public.poll_trip_id(poll_id)));
create policy "options_insert" on public.poll_options for insert to authenticated
  with check (public.is_trip_member(public.poll_trip_id(poll_id)));
create policy "options_delete" on public.poll_options for delete to authenticated
  using (public.is_trip_member(public.poll_trip_id(poll_id)));

create policy "votes_select" on public.poll_votes for select to authenticated
  using (public.is_trip_member(public.option_trip_id(poll_option_id)));
create policy "votes_insert" on public.poll_votes for insert to authenticated
  with check (user_id = auth.uid() and public.option_poll_open(poll_option_id));
create policy "votes_delete" on public.poll_votes for delete to authenticated
  using (user_id = auth.uid());

create policy "checklists_select" on public.checklists for select to authenticated
  using (public.is_trip_member(trip_id) and (user_id is null or user_id = auth.uid()));
create policy "checklists_insert" on public.checklists for insert to authenticated
  with check (public.is_trip_member(trip_id) and (user_id is null or user_id = auth.uid()));
create policy "checklists_update" on public.checklists for update to authenticated
  using (public.is_trip_member(trip_id) and (user_id is null or user_id = auth.uid()))
  with check (public.is_trip_member(trip_id) and (user_id is null or user_id = auth.uid()));
create policy "checklists_delete" on public.checklists for delete to authenticated
  using (public.is_trip_member(trip_id) and (user_id is null or user_id = auth.uid()));

create policy "checklist_items_all" on public.checklist_items for all to authenticated
  using (public.can_access_checklist(checklist_id)) with check (public.can_access_checklist(checklist_id));

-- ---------- Realtime ----------
alter table public.expenses replica identity full;
alter table public.expense_splits replica identity full;
alter table public.settlements replica identity full;
alter table public.polls replica identity full;
alter table public.poll_options replica identity full;
alter table public.poll_votes replica identity full;
alter table public.checklists replica identity full;
alter table public.checklist_items replica identity full;

do $$
declare
  t text;
begin
  foreach t in array array['expenses', 'expense_splits', 'settlements', 'polls', 'poll_options', 'poll_votes', 'checklists', 'checklist_items']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
