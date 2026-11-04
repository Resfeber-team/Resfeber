-- =========================================================
-- Phase 5: 합류 핀, 마커 사진
-- =========================================================

-- "여기서 만나자" 합류 핀 (여행방당 1개)
create table if not exists public.meeting_points (
  trip_id uuid primary key references public.trips(id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  label text,
  meet_at timestamptz,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz default now()
);

alter table public.meeting_points enable row level security;
create policy "meeting_select" on public.meeting_points for select to authenticated using (public.is_trip_member(trip_id));
create policy "meeting_insert" on public.meeting_points for insert to authenticated with check (public.is_trip_member(trip_id));
create policy "meeting_update" on public.meeting_points for update to authenticated using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id));
create policy "meeting_delete" on public.meeting_points for delete to authenticated using (public.is_trip_member(trip_id));

-- 마커 사진
create table if not exists public.marker_photos (
  id uuid primary key default gen_random_uuid(),
  marker_id uuid references public.markers(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete cascade,
  user_id uuid references auth.users(id) default auth.uid(),
  path text not null,
  created_at timestamptz default now()
);
create index if not exists marker_photos_marker_idx on public.marker_photos(marker_id);
create index if not exists marker_photos_trip_idx on public.marker_photos(trip_id);

alter table public.marker_photos enable row level security;
create policy "photos_select" on public.marker_photos for select to authenticated using (public.is_trip_member(trip_id));
create policy "photos_insert" on public.marker_photos for insert to authenticated
  with check (public.is_trip_member(trip_id) and user_id = auth.uid() and public.marker_trip_id(marker_id) = trip_id);
create policy "photos_delete" on public.marker_photos for delete to authenticated using (user_id = auth.uid());

alter table public.meeting_points replica identity full;
alter table public.marker_photos replica identity full;
do $$
begin
  begin alter publication supabase_realtime add table public.meeting_points; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.marker_photos; exception when duplicate_object then null; end;
end $$;

-- Storage: 경로 규칙 = {trip_id}/{marker_id}/{파일명}
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marker-photos', 'marker-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy "marker_photos_read" on storage.objects for select to authenticated
  using (bucket_id = 'marker-photos' and public.is_trip_member(((storage.foldername(name))[1])::uuid));
create policy "marker_photos_upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'marker-photos' and public.is_trip_member(((storage.foldername(name))[1])::uuid));
create policy "marker_photos_remove" on storage.objects for delete to authenticated
  using (bucket_id = 'marker-photos' and owner = auth.uid());
