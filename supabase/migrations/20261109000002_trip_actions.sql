-- 여러 행을 함께 변경하는 작업은 모두 성공하거나 모두 취소한다.
create or replace function public.save_expense_v2(payload jsonb, splits jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  eid uuid := (payload->>'id')::uuid;
  tid uuid := (payload->>'trip_id')::uuid;
  total numeric := (payload->>'amount')::numeric;
begin
  if auth.uid() is null or not public.is_trip_member(tid) then raise exception 'not a member'; end if;
  perform pg_advisory_xact_lock(hashtextextended(eid::text, 0));
  if total is null or total <= 0 or total::text in ('NaN','Infinity','-Infinity') then raise exception 'invalid amount'; end if;
  if not exists (select 1 from public.trip_members where trip_id=tid and user_id=(payload->>'paid_by')::uuid) then raise exception 'invalid payer'; end if;
  if coalesce(jsonb_typeof(splits),'') <> 'array' or jsonb_array_length(splits) < 1 then raise exception 'invalid splits'; end if;
  if exists (select 1 from jsonb_array_elements(splits) s where (s->>'amount') is null or (s->>'amount')::numeric < 0 or (s->>'amount')::numeric::text in ('NaN','Infinity','-Infinity') or not exists (select 1 from public.trip_members m where m.trip_id=tid and m.user_id=(s->>'user_id')::uuid)) then raise exception 'invalid split'; end if;
  if abs((select sum((s->>'amount')::numeric) from jsonb_array_elements(splits) s)-total) > 0.000001 then raise exception 'split total mismatch'; end if;
  if payload->>'marker_id' is not null and not exists (select 1 from public.markers where id=(payload->>'marker_id')::uuid and trip_id=tid) then raise exception 'invalid marker'; end if;
  if exists (select 1 from public.expenses where id=eid and trip_id<>tid) then raise exception 'invalid expense'; end if;
  insert into public.expenses(id,trip_id,paid_by,amount,currency,amount_krw,category,description,marker_id,split_type,spent_at,receipt)
  values(eid,tid,(payload->>'paid_by')::uuid,total,payload->>'currency',(payload->>'amount_krw')::numeric,payload->>'category',payload->>'description',(payload->>'marker_id')::uuid,payload->>'split_type',(payload->>'spent_at')::date,payload->'receipt')
  on conflict(id) do update set paid_by=excluded.paid_by,amount=excluded.amount,currency=excluded.currency,amount_krw=excluded.amount_krw,category=excluded.category,description=excluded.description,marker_id=excluded.marker_id,split_type=excluded.split_type,spent_at=excluded.spent_at,receipt=excluded.receipt;
  delete from public.expense_splits where expense_id=eid;
  insert into public.expense_splits(expense_id,user_id,amount,weight)
  select eid,(s->>'user_id')::uuid,(s->>'amount')::numeric,(s->>'weight')::numeric from jsonb_array_elements(splits) s;
  return eid;
end;
$$;

create or replace function public.apply_day_plan(tid uuid, day date, stops jsonb)
returns void language plpgsql security invoker set search_path = public as $$
declare s jsonb; mid uuid; kind text; n integer := 100;
begin
  if auth.uid() is null or not public.is_trip_member(tid) then raise exception 'not a member'; end if;
  perform pg_advisory_xact_lock(hashtextextended(tid::text || day::text, 0));
  if not exists (select 1 from public.trips where id=tid and day between start_date and end_date) then raise exception 'invalid date'; end if;
  if coalesce(jsonb_typeof(stops),'')<>'array' or jsonb_array_length(stops) not between 1 and 40 then raise exception 'invalid plan'; end if;
  delete from public.schedule_items where trip_id=tid and date=day and type in ('spot','breakfast','lunch','dinner');
  for s in select value from jsonb_array_elements(stops) loop
    mid := (s->>'markerId')::uuid;
    kind := case when s->>'kind'='meal' then s->>'meal' else 'spot' end;
    if kind is null or kind not in ('spot','breakfast','lunch','dinner') or coalesce(s->>'time','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'invalid stop'; end if;
    if mid is not null and not exists (select 1 from public.markers where id=mid and trip_id=tid) then raise exception 'invalid marker'; end if;
    insert into public.schedule_items(trip_id,date,time,type,title,marker_id,order_index)
    values(tid,day,(s->>'time')::time,kind,left(s->>'name',100),mid,n);
    n := n+10;
    if mid is not null then update public.markers set date_tag=day where id=mid; end if;
  end loop;
end;
$$;

create table if not exists public.applied_suggestions (
  id uuid primary key,
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.applied_suggestions enable row level security;
create policy "suggestions_self" on public.applied_suggestions for all to authenticated
  using(user_id=auth.uid() and public.is_trip_member(trip_id))
  with check(user_id=auth.uid() and public.is_trip_member(trip_id));

create or replace function public.apply_trip_suggestion(tid uuid, action jsonb)
returns void language plpgsql security invoker set search_path = public as $$
declare
  aid uuid := (action->>'id')::uuid;
  mid uuid := (action->>'markerId')::uuid;
  place jsonb := action->'place';
  day date := (action->>'date')::date;
  kind text := action->>'kind';
  slot text := action->>'type';
  cid uuid;
begin
  if auth.uid() is null or not public.is_trip_member(tid) then raise exception 'not a member'; end if;
  if aid is null or kind is null or kind not in ('add_place','add_schedule','add_checklist') then raise exception 'invalid action'; end if;
  perform pg_advisory_xact_lock(hashtextextended(aid::text,0));
  if exists (select 1 from public.applied_suggestions where id=aid) then return; end if;
  if day is not null and not exists (select 1 from public.trips where id=tid and day between start_date and end_date) then raise exception 'invalid date'; end if;
  if place is not null and place <> 'null'::jsonb then
    if (place->>'lat') is null or (place->>'lng') is null or (place->>'lat')::float8 not between -90 and 90 or (place->>'lng')::float8 not between -180 and 180 or nullif(trim(place->>'name'),'') is null or coalesce(place->>'category','') not in ('spot','restaurant','hotel','subway','bus','other') then raise exception 'invalid place'; end if;
    select id into mid from public.markers where trip_id=tid and place_id=place->>'placeId' limit 1;
    if mid is null then
      insert into public.markers(trip_id,name,lat,lng,place_id,address,category,date_tag)
      values(tid,left(place->>'name',100),(place->>'lat')::float8,(place->>'lng')::float8,place->>'placeId',left(place->>'address',500),place->>'category',day) returning id into mid;
    end if;
  end if;
  if mid is not null and not exists(select 1 from public.markers where id=mid and trip_id=tid) then raise exception 'invalid marker'; end if;
  if kind='add_place' and mid is null then raise exception 'missing place'; end if;
  if kind='add_schedule' then
    if day is null or slot is null or slot not in ('spot','breakfast','lunch','dinner') then raise exception 'invalid schedule'; end if;
    if slot in ('breakfast','lunch','dinner') then
      insert into public.schedule_items(trip_id,date,type,time,title,marker_id,order_index)
      values(tid,day,slot,(action->>'time')::time,left(action->>'title',100),mid,9999)
      on conflict(trip_id,date,type) where type in ('breakfast','lunch','dinner')
      do update set title=excluded.title,marker_id=excluded.marker_id,time=coalesce(excluded.time,schedule_items.time)
      where schedule_items.marker_id is null and nullif(trim(schedule_items.title),'') is null;
      if not found then raise exception 'meal slot is already filled'; end if;
    else
      insert into public.schedule_items(trip_id,date,type,time,title,marker_id,order_index)
      values(tid,day,slot,(action->>'time')::time,left(action->>'title',100),mid,9999);
    end if;
  elsif kind='add_checklist' then
    if coalesce(jsonb_typeof(action->'items'),'')<>'array' or jsonb_array_length(action->'items') not between 1 and 100 then raise exception 'invalid items'; end if;
    perform pg_advisory_xact_lock(hashtextextended(tid::text || coalesce(action->>'title','준비물'),0));
    select id into cid from public.checklists where trip_id=tid and user_id is null and title=left(coalesce(action->>'title','준비물'),60) limit 1;
    if cid is null then insert into public.checklists(trip_id,title) values(tid,left(coalesce(action->>'title','준비물'),60)) returning id into cid; end if;
    insert into public.checklist_items(checklist_id,content,order_index)
    select cid,left(trim(v),100),1000+ord::int from jsonb_array_elements_text(action->'items') with ordinality a(v,ord)
    where trim(v)<>'' and not exists(select 1 from public.checklist_items where checklist_id=cid and content=left(trim(v),100));
  end if;
  insert into public.applied_suggestions(id,trip_id) values(aid,tid);
end;
$$;

revoke all on function public.save_expense_v2(jsonb,jsonb), public.apply_day_plan(uuid,date,jsonb), public.apply_trip_suggestion(uuid,jsonb) from public, anon;
grant execute on function public.save_expense_v2(jsonb,jsonb), public.apply_day_plan(uuid,date,jsonb), public.apply_trip_suggestion(uuid,jsonb) to authenticated;

create or replace function public.create_trip_poll(tid uuid, question text, mode text, deadline timestamptz, schedule_id uuid, options jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare pid uuid;
begin
  if auth.uid() is null or not public.is_trip_member(tid) then raise exception 'not a member'; end if;
  if nullif(trim(question),'') is null or length(question)>80 or mode is null or mode not in ('single','multiple') then raise exception 'invalid poll'; end if;
  if coalesce(jsonb_typeof(options),'')<>'array' or jsonb_array_length(options) not between 2 and 30 then raise exception 'invalid options'; end if;
  if deadline is not null and deadline <= now() then raise exception 'deadline has passed'; end if;
  if schedule_id is not null and not exists(select 1 from public.schedule_items where id=schedule_id and trip_id=tid) then raise exception 'invalid schedule'; end if;
  if exists(select 1 from jsonb_array_elements(options) o where nullif(trim(o->>'label'),'') is null or length(o->>'label')>100 or ((o->>'marker_id') is not null and not exists(select 1 from public.markers where id=(o->>'marker_id')::uuid and trip_id=tid))) then raise exception 'invalid option'; end if;
  insert into public.polls(trip_id,question,type,deadline,schedule_item_id) values(tid,trim(question),mode,deadline,schedule_id) returning id into pid;
  insert into public.poll_options(poll_id,label,marker_id) select pid,trim(o->>'label'),(o->>'marker_id')::uuid from jsonb_array_elements(options) o;
  return pid;
end;
$$;
revoke all on function public.create_trip_poll(uuid,text,text,timestamptz,uuid,jsonb) from public, anon;
grant execute on function public.create_trip_poll(uuid,text,text,timestamptz,uuid,jsonb) to authenticated;

-- 단일 선택 제한은 직접 INSERT로 우회할 수 없게 한다.
drop policy if exists "votes_insert" on public.poll_votes;
drop policy if exists "votes_delete" on public.poll_votes;
create policy "votes_delete" on public.poll_votes for delete to authenticated
using(user_id=auth.uid() and public.option_poll_open(poll_option_id));

create or replace function public.cast_vote(oid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare p public.polls;
begin
  select pl.* into p from public.polls pl join public.poll_options o on o.poll_id=pl.id where o.id=oid for update of pl;
  if p.id is null or auth.uid() is null or not public.is_trip_member(p.trip_id) or p.closed or (p.deadline is not null and p.deadline<=now()) then raise exception 'poll is closed'; end if;
  if p.type='single' then
    delete from public.poll_votes v using public.poll_options o where v.poll_option_id=o.id and o.poll_id=p.id and v.user_id=auth.uid();
    insert into public.poll_votes(poll_option_id,user_id) values(oid,auth.uid());
  elsif exists(select 1 from public.poll_votes where poll_option_id=oid and user_id=auth.uid()) then
    delete from public.poll_votes where poll_option_id=oid and user_id=auth.uid();
  else
    insert into public.poll_votes(poll_option_id,user_id) values(oid,auth.uid());
  end if;
end;
$$;
revoke all on function public.cast_vote(uuid) from public, anon;
grant execute on function public.cast_vote(uuid) to authenticated;
