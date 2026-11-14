-- 오프라인 지도(PMTiles) 공개 버킷: 누구나 읽기, 업로드는 서비스 키(스크립트)로만
insert into storage.buckets (id, name, public, file_size_limit)
values ('offline-maps', 'offline-maps', true, 52428800)
on conflict (id) do nothing;
