-- =========================================================
-- 여행 앨범: marker_photos를 여행방 전체 사진 테이블로 확장
-- 경로 규칙 = {trip_id}/album/{uuid}.jpg (썸네일 {uuid}_t.jpg)
--          또는 {trip_id}/{marker_id}/{uuid}.jpg
-- =========================================================

alter table public.marker_photos
  add column if not exists taken_at timestamptz,
  add column if not exists lat double precision,
  add column if not exists lng double precision,
  add column if not exists caption text,
  add column if not exists width int,
  add column if not exists height int,
  add column if not exists thumb_path text;

-- 마커가 지워져도 앨범 사진은 남긴다
alter table public.marker_photos drop constraint if exists marker_photos_marker_id_fkey;
alter table public.marker_photos
  add constraint marker_photos_marker_id_fkey foreign key (marker_id) references public.markers(id) on delete set null;

create index if not exists marker_photos_trip_taken_idx on public.marker_photos(trip_id, taken_at);

-- 마커 없이 올리는 앨범 사진 허용
drop policy if exists "photos_insert" on public.marker_photos;
create policy "photos_insert" on public.marker_photos for insert to authenticated
  with check (
    public.is_trip_member(trip_id)
    and user_id = auth.uid()
    and (marker_id is null or public.marker_trip_id(marker_id) = trip_id)
  );

-- 올린 사람만 설명·장소 연결 수정
drop policy if exists "photos_update" on public.marker_photos;
create policy "photos_update" on public.marker_photos for update to authenticated
  using (user_id = auth.uid() and public.is_trip_member(trip_id))
  with check (
    user_id = auth.uid()
    and public.is_trip_member(trip_id)
    and (marker_id is null or public.marker_trip_id(marker_id) = trip_id)
  );
