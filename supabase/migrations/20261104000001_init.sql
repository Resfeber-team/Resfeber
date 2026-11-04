-- =========================================================
-- Phase 1: 프로필, 여행방, 멤버, 마커, 마커 코멘트
-- =========================================================

create extension if not exists pgcrypto;

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  email text,
  created_at timestamptz default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'),
    new.email
  )
  on conflict (id) do update
    set display_name = excluded.display_name,
        avatar_url = excluded.avatar_url,
        email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- trips ----------
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  destination text,
  start_date date not null,
  end_date date not null,
  invite_code text unique not null default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz default now(),
  -- 확장 컬럼: 여행지 좌표(날씨/지도 중심), 현지 통화
  dest_lat double precision,
  dest_lng double precision,
  currency text not null default 'JPY',
  constraint trips_date_range check (end_date >= start_date)
);

-- ---------- trip_members ----------
create table if not exists public.trip_members (
  trip_id uuid references public.trips(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text check (role in ('owner', 'member')) default 'member',
  joined_at timestamptz default now(),
  primary key (trip_id, user_id)
);
create index if not exists trip_members_user_idx on public.trip_members(user_id);

-- ---------- markers ----------
create table if not exists public.markers (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips(id) on delete cascade,
  created_by uuid references auth.users(id) default auth.uid(),
  name text not null,
  category text check (category in ('spot', 'restaurant', 'hotel', 'subway', 'bus', 'other')) default 'spot',
  lat double precision not null,
  lng double precision not null,
  place_id text,
  memo text,
  date_tag date,
  order_index integer default 0,
  created_at timestamptz default now(),
  address text
);
create index if not exists markers_trip_idx on public.markers(trip_id);

-- ---------- marker_comments ----------
create table if not exists public.marker_comments (
  id uuid primary key default gen_random_uuid(),
  marker_id uuid references public.markers(id) on delete cascade,
  user_id uuid references auth.users(id) default auth.uid(),
  content text not null,
  created_at timestamptz default now()
);
create index if not exists marker_comments_marker_idx on public.marker_comments(marker_id);

-- ---------- 권한 헬퍼 ----------
create or replace function public.is_trip_member(tid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = tid and user_id = auth.uid()
  );
$$;

create or replace function public.is_trip_owner(tid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = tid and user_id = auth.uid() and role = 'owner'
  );
$$;

create or replace function public.shares_trip_with(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.trip_members a
    join public.trip_members b on a.trip_id = b.trip_id
    where a.user_id = auth.uid() and b.user_id = uid
  );
$$;

create or replace function public.marker_trip_id(mid uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select trip_id from public.markers where id = mid;
$$;

-- 여행방 생성 시 생성자를 owner로 자동 등록
create or replace function public.handle_new_trip()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.trip_members (trip_id, user_id, role)
  values (new.id, new.created_by, 'owner')
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_trip_created on public.trips;
create trigger on_trip_created
  after insert on public.trips
  for each row execute function public.handle_new_trip();

-- 초대 코드로 합류
create or replace function public.join_trip(code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  tid uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select id into tid from public.trips where invite_code = upper(trim(code));
  if tid is null then
    raise exception 'invalid invite code';
  end if;

  insert into public.trip_members (trip_id, user_id, role)
  values (tid, auth.uid(), 'member')
  on conflict do nothing;

  return tid;
end;
$$;

-- 초대 코드로 여행방 미리보기 (합류 전)
create or replace function public.preview_trip(code text)
returns table (id uuid, name text, destination text, start_date date, end_date date, member_count bigint)
language sql
stable
security definer
set search_path = public
as $$
  select t.id, t.name, t.destination, t.start_date, t.end_date,
         (select count(*) from public.trip_members m where m.trip_id = t.id)
  from public.trips t
  where t.invite_code = upper(trim(code));
$$;

-- 초대 코드 재발급 (owner 전용)
create or replace function public.regenerate_invite_code(tid uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  new_code text;
begin
  if not public.is_trip_owner(tid) then
    raise exception 'only owner can regenerate invite code';
  end if;
  new_code := upper(substr(md5(gen_random_uuid()::text), 1, 8));
  update public.trips set invite_code = new_code where id = tid;
  return new_code;
end;
$$;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.markers enable row level security;
alter table public.marker_comments enable row level security;

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_trip_with(id));
drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles for insert to authenticated
  with check (id = auth.uid());

drop policy if exists "trips_select" on public.trips;
create policy "trips_select" on public.trips for select to authenticated
  using (public.is_trip_member(id) or created_by = auth.uid());
drop policy if exists "trips_insert" on public.trips;
create policy "trips_insert" on public.trips for insert to authenticated
  with check (created_by = auth.uid());
drop policy if exists "trips_update" on public.trips;
create policy "trips_update" on public.trips for update to authenticated
  using (public.is_trip_owner(id)) with check (public.is_trip_owner(id));
drop policy if exists "trips_delete" on public.trips;
create policy "trips_delete" on public.trips for delete to authenticated
  using (public.is_trip_owner(id));

drop policy if exists "members_select" on public.trip_members;
create policy "members_select" on public.trip_members for select to authenticated
  using (public.is_trip_member(trip_id));
drop policy if exists "members_delete" on public.trip_members;
create policy "members_delete" on public.trip_members for delete to authenticated
  using ((user_id = auth.uid() and role <> 'owner') or (public.is_trip_owner(trip_id) and user_id <> auth.uid()));

create policy "markers_select" on public.markers for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "markers_insert" on public.markers for insert to authenticated
  with check (public.is_trip_member(trip_id) and created_by = auth.uid());
create policy "markers_update" on public.markers for update to authenticated
  using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id));
create policy "markers_delete" on public.markers for delete to authenticated
  using (public.is_trip_member(trip_id));

create policy "comments_select" on public.marker_comments for select to authenticated
  using (public.is_trip_member(public.marker_trip_id(marker_id)));
create policy "comments_insert" on public.marker_comments for insert to authenticated
  with check (user_id = auth.uid() and public.is_trip_member(public.marker_trip_id(marker_id)));
create policy "comments_delete" on public.marker_comments for delete to authenticated
  using (user_id = auth.uid());

-- ---------- Realtime ----------
alter table public.markers replica identity full;
alter table public.marker_comments replica identity full;
alter table public.trip_members replica identity full;
alter table public.trips replica identity full;

do $$
begin
  begin alter publication supabase_realtime add table public.markers; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.marker_comments; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.trip_members; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.trips; exception when duplicate_object then null; end;
end $$;
