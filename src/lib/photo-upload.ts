"use client";

import { createClient } from "@/lib/supabase/client";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";
import type { MarkerPhoto } from "@/types/db";

/**
 * 여행 사진 업로드 파이프라인 (앨범·마커 사진 공용)
 * EXIF 읽기 → 압축(원본 2048px + 썸네일 480px) → 업로드 → 행 저장
 * 모듈 단위 큐라서 화면을 옮겨도 업로드가 이어진다.
 */

export const PHOTO_BUCKET = "marker-photos";
export const MAX_FILES_PER_PICK = 30;
const CONCURRENCY = 3;
const FULL_MAX = 2048;
const THUMB_MAX = 480;
const MAX_ORIGINAL_BYTES = 10 * 1024 * 1024;
const ORIGINAL_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" };
const AUTO_LINK_METERS = 200;

export type UploadStatus = "queued" | "processing" | "uploading" | "saving" | "done" | "error";

export type UploadItem = {
  id: string;
  tripId: string;
  markerId: string | null;
  fileName: string;
  /** 즉시 보여줄 로컬 미리보기 (object URL) */
  previewUrl: string | null;
  status: UploadStatus;
  progress: number;
  error?: string;
  width?: number | null;
  height?: number | null;
  takenAt?: string | null;
  row?: MarkerPhoto;
  createdAt: number;
};

type LatLng = { id: string; lat: number; lng: number };

type Job = {
  file: File;
  userId: string;
  autoLink: LatLng[] | null;
  /** 재시도해도 같은 행·파일 경로를 쓰도록 큐에 넣을 때 정해 둔다 */
  photoId: string;
  /** 요청을 보낸 적 있는 저장소 경로 (실패 시 정리 대상) */
  attempted: Set<string>;
};

export type PhotoMeta = {
  takenAt: string | null;
  lat: number | null;
  lng: number | null;
  orientation: number | null;
  width: number | null;
  height: number | null;
};

// ---------- 스토어 ----------

let items: UploadItem[] = [];
const jobs = new Map<string, Job>();
const listeners = new Set<() => void>();
/** 업로드가 끝난 사진의 로컬 미리보기 (서명 URL이 오기 전까지 사용) */
const previewByRow = new Map<string, string>();
let active = 0;

function emit() {
  items = [...items];
  listeners.forEach((l) => l());
}

function patch(id: string, next: Partial<UploadItem>) {
  const i = items.findIndex((it) => it.id === id);
  if (i < 0) return;
  items[i] = { ...items[i], ...next };
  emit();
}

export function subscribeUploads(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getUploadsSnapshot() {
  return items;
}

export function getLocalPreview(rowId: string) {
  return previewByRow.get(rowId) ?? null;
}

const releasing = new Set<string>();

/** 서명 URL로 바뀐 뒤 잠시 기다렸다가 로컬 미리보기를 해제 */
export function releaseLocalPreview(rowId: string, delay = 3000) {
  if (releasing.has(rowId) || !previewByRow.has(rowId)) return;
  releasing.add(rowId);
  setTimeout(() => {
    const url = previewByRow.get(rowId);
    if (url) URL.revokeObjectURL(url);
    previewByRow.delete(rowId);
    releasing.delete(rowId);
  }, delay);
}

// ---------- EXIF / 이미지 처리 ----------

function finite(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

const EXIF_DT = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/;
const EXIF_OFFSET = /^([+-])(\d{2}):?(\d{2})$/;

function parseExifDateParts(raw: unknown) {
  if (typeof raw !== "string") return null;
  const m = EXIF_DT.exec(raw.trim());
  if (!m) return null;
  const [y, mo, d, h, mi, se] = m.slice(1).map(Number);
  if (!y || !mo || !d) return null;
  return { y, mo, d, h, mi, se };
}

/**
 * 촬영 시각(UTC ISO) 계산
 * 1) DateTimeOriginal + OffsetTimeOriginal(시간대)
 * 2) GPS 날짜·시각 (항상 UTC)
 * 3) 시간대 정보가 없으면 기기 시간대로 해석 (여행지 시간대는 저장돼 있지 않아 쓰지 않는다)
 */
function exifTakenAt(out: Record<string, unknown>): string | null {
  const raw = out.DateTimeOriginal ?? out.CreateDate ?? out.DateTime;
  const parts = parseExifDateParts(raw);
  const offsetRaw = out.OffsetTimeOriginal ?? out.OffsetTimeDigitized ?? out.OffsetTime;
  if (parts) {
    const off = typeof offsetRaw === "string" ? EXIF_OFFSET.exec(offsetRaw.trim()) : null;
    if (off) {
      const sign = off[1] === "-" ? -1 : 1;
      const minutes = sign * (Number(off[2]) * 60 + Number(off[3]));
      const utc = Date.UTC(parts.y, parts.mo - 1, parts.d, parts.h, parts.mi, parts.se) - minutes * 60_000;
      return new Date(utc).toISOString();
    }
  }
  const gpsDate = parseExifDateParts(typeof out.GPSDateStamp === "string" ? `${out.GPSDateStamp} 00:00:00` : null);
  const gpsTime = out.GPSTimeStamp;
  if (gpsDate && Array.isArray(gpsTime) && gpsTime.length >= 3 && gpsTime.every(finite)) {
    const [h, mi, se] = gpsTime as number[];
    const utc = Date.UTC(gpsDate.y, gpsDate.mo - 1, gpsDate.d, h, mi, Math.floor(se));
    if (Number.isFinite(utc)) return new Date(utc).toISOString();
  }
  if (!parts) return null;
  const local = new Date(parts.y, parts.mo - 1, parts.d, parts.h, parts.mi, parts.se);
  return Number.isNaN(local.getTime()) ? null : local.toISOString();
}

/** 압축 전에 원본에서 촬영 시각·GPS·방향을 읽는다 */
export async function readPhotoMeta(file: Blob): Promise<PhotoMeta> {
  const empty: PhotoMeta = { takenAt: null, lat: null, lng: null, orientation: null, width: null, height: null };
  try {
    const exifr = (await import("exifr")).default;
    const out = await exifr.parse(file, {
      tiff: true,
      exif: true,
      gps: true,
      ifd1: false,
      xmp: false,
      icc: false,
      iptc: false,
      jfif: false,
      ihdr: false,
      translateValues: false,
      // 날짜를 원본 문자열로 받아 시간대를 직접 계산한다
      reviveValues: false,
    });
    if (!out) return empty;
    const takenAt = exifTakenAt(out);
    const lat = finite(out.latitude) && Math.abs(out.latitude) <= 90 ? out.latitude : null;
    const lng = finite(out.longitude) && Math.abs(out.longitude) <= 180 ? out.longitude : null;
    const orientation = finite(out.Orientation) ? out.Orientation : null;
    let width = finite(out.ExifImageWidth) ? out.ExifImageWidth : finite(out.ImageWidth) ? out.ImageWidth : null;
    let height = finite(out.ExifImageHeight) ? out.ExifImageHeight : finite(out.ImageHeight) ? out.ImageHeight : null;
    // 5~8은 90도 회전 → 가로세로 교체
    if (orientation && orientation >= 5 && width && height) [width, height] = [height, width];
    const hasGps = lat !== null && lng !== null && !(lat === 0 && lng === 0);
    return { takenAt, lat: hasGps ? lat : null, lng: hasGps ? lng : null, orientation, width, height };
  } catch {
    return empty;
  }
}

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void };

async function decode(file: Blob): Promise<Decoded | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
  } catch {
    // 일부 브라우저는 createImageBitmap이 HEIC 등을 못 읽지만 <img>는 읽는다
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    if (!img.naturalWidth) throw new Error("empty");
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}

function render(img: Decoded, max: number, quality: number): Promise<Blob | null> {
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img.source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) =>
    canvas.toBlob(
      (b) => {
        canvas.width = 0;
        canvas.height = 0;
        resolve(b);
      },
      "image/jpeg",
      quality
    )
  );
}

export type ProcessedPhoto = {
  full: Blob;
  fullType: string;
  ext: string;
  thumb: Blob | null;
  width: number | null;
  height: number | null;
  meta: PhotoMeta;
};

function originalType(file: File) {
  if (file.type) return file.type;
  return /\.hei[cf]$/i.test(file.name) ? "image/heic" : "";
}

/** 원본(2048px)·썸네일(480px) JPEG 생성. 디코딩 실패 시 허용 형식이면 원본 그대로 */
export async function processPhoto(file: File): Promise<ProcessedPhoto> {
  const meta = await readPhotoMeta(file);
  const decoded = await decode(file);
  if (decoded) {
    try {
      const full = await render(decoded, FULL_MAX, 0.85);
      const thumb = await render(decoded, THUMB_MAX, 0.8);
      if (full) return { full, fullType: "image/jpeg", ext: "jpg", thumb, width: decoded.width, height: decoded.height, meta };
    } finally {
      decoded.close();
    }
  }
  const type = originalType(file);
  const ext = ORIGINAL_TYPES[type];
  if (!ext) throw new Error("지원하지 않는 사진 형식이에요.");
  if (file.size > MAX_ORIGINAL_BYTES) throw new Error("사진이 너무 커요. (최대 10MB)");
  return { full: file, fullType: type, ext, thumb: null, width: meta.width, height: meta.height, meta };
}

// ---------- 업로드 ----------

async function putObject(path: string, body: Blob, contentType: string, onProgress: (p: number) => void) {
  const supabase = createClient();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token ?? SUPABASE_ANON_KEY;
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${SUPABASE_URL}/storage/v1/object/${PHOTO_BUCKET}/${path}`);
    xhr.setRequestHeader("authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", SUPABASE_ANON_KEY);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("cache-control", "max-age=31536000");
    xhr.setRequestHeader("content-type", contentType);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      // 이전 시도에서 이미 올라간 파일 (응답만 유실된 경우)
      if (xhr.status === 409 || (xhr.status === 400 && /duplicate|already exists/i.test(xhr.responseText))) return resolve();
      reject(new Error(`upload ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error("network"));
    xhr.ontimeout = () => reject(new Error("timeout"));
    xhr.timeout = 120_000;
    xhr.send(body);
  });
}

export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** EXIF 좌표에서 가장 가까운 장소 (반경 200m 이내) */
export function nearestMarker<T extends { lat: number; lng: number }>(lat: number, lng: number, markers: T[], within = AUTO_LINK_METERS): T | null {
  let best: T | null = null;
  let bestD = within;
  for (const m of markers) {
    const d = distanceMeters({ lat, lng }, m);
    if (d <= bestD) {
      best = m;
      bestD = d;
    }
  }
  return best;
}

/** 행 존재 여부: 행 | null(없음) | undefined(확인 실패) */
async function findRow(photoId: string): Promise<MarkerPhoto | null | undefined> {
  const { data, error } = await createClient().from("marker_photos").select("*").eq("id", photoId).maybeSingle();
  if (error) return undefined;
  return (data as MarkerPhoto | null) ?? null;
}

/** 행이 없다는 게 확인된 경우에만 올린 파일을 지운다 */
async function cleanupAttempted(job: Job) {
  if (!job.attempted.size) return;
  const row = await findRow(job.photoId);
  if (row !== null) return;
  const paths = Array.from(job.attempted);
  const { error } = await createClient().storage.from(PHOTO_BUCKET).remove(paths);
  if (!error) paths.forEach((p) => job.attempted.delete(p));
}

function finish(id: string, row: MarkerPhoto) {
  const current = items.find((it) => it.id === id);
  if (current?.previewUrl) previewByRow.set(row.id, current.previewUrl);
  patch(id, { status: "done", progress: 1, row, error: undefined });
  jobs.delete(id);
}

async function run(id: string) {
  const job = jobs.get(id);
  const item = items.find((it) => it.id === id);
  if (!job || !item) return;
  const supabase = createClient();
  try {
    patch(id, { status: "processing", progress: 0.04, error: undefined });
    const p = await processPhoto(job.file);
    if (p.thumb) {
      const old = items.find((it) => it.id === id)?.previewUrl;
      patch(id, { previewUrl: URL.createObjectURL(p.thumb) });
      if (old) setTimeout(() => URL.revokeObjectURL(old), 1000);
    }
    patch(id, { status: "uploading", progress: 0.1, width: p.width, height: p.height, takenAt: p.meta.takenAt });

    const dir = item.markerId ? `${item.tripId}/${item.markerId}` : `${item.tripId}/album`;
    const path = `${dir}/${job.photoId}.${p.ext}`;
    const thumbPath = p.thumb ? `${dir}/${job.photoId}_t.jpg` : null;
    const fullShare = p.thumb ? 0.75 : 0.85;

    // 응답이 유실돼도 정리할 수 있게 요청 전에 경로를 기록한다
    job.attempted.add(path);
    await putObject(path, p.full, p.fullType, (r) => patch(id, { progress: 0.1 + r * fullShare }));
    if (p.thumb && thumbPath) {
      job.attempted.add(thumbPath);
      await putObject(thumbPath, p.thumb, "image/jpeg", (r) => patch(id, { progress: 0.85 + r * 0.1 }));
    }

    patch(id, { status: "saving", progress: 0.96 });
    let markerId = item.markerId;
    if (!markerId && job.autoLink && p.meta.lat !== null && p.meta.lng !== null) {
      markerId = nearestMarker(p.meta.lat, p.meta.lng, job.autoLink)?.id ?? null;
    }
    const { data, error } = await supabase
      .from("marker_photos")
      .insert({
        id: job.photoId,
        trip_id: item.tripId,
        user_id: job.userId,
        marker_id: markerId,
        path,
        thumb_path: thumbPath,
        taken_at: p.meta.takenAt,
        lat: p.meta.lat,
        lng: p.meta.lng,
        width: p.width,
        height: p.height,
      })
      .select()
      .single();
    if (error) {
      // 이전 시도에서 이미 저장된 행
      const existing = error.code === "23505" ? await findRow(job.photoId) : null;
      if (!existing) throw error;
      finish(id, existing);
      return;
    }
    finish(id, data as MarkerPhoto);
  } catch (e) {
    // 저장은 됐는데 응답만 못 받은 경우
    const existing = await findRow(job.photoId);
    if (existing) {
      finish(id, existing);
      return;
    }
    if (existing === null) await cleanupAttempted(job).catch(() => {});
    const message = e instanceof Error && /[가-힣]/.test(e.message) ? e.message : "업로드에 실패했어요.";
    patch(id, { status: "error", error: message });
  }
}

function pump() {
  while (active < CONCURRENCY) {
    const next = items.find((it) => it.status === "queued" && jobs.has(it.id));
    if (!next) return;
    active++;
    patch(next.id, { status: "processing" });
    run(next.id).finally(() => {
      active--;
      pump();
    });
  }
}

export type EnqueueOptions = {
  tripId: string;
  userId: string;
  /** 마커 시트에서 올릴 때 */
  markerId?: string | null;
  /** 앨범에서 올릴 때: EXIF GPS로 가까운 장소에 자동 연결 */
  autoLinkMarkers?: LatLng[];
};

/** 사진 여러 장을 큐에 넣는다. 실제로 넣은 개수를 돌려준다. */
export function enqueuePhotos(files: FileList | File[], opts: EnqueueOptions) {
  const list = Array.from(files)
    .filter((f) => f.type.startsWith("image/") || /\.(hei[cf]|jpe?g|png|webp)$/i.test(f.name))
    .slice(0, MAX_FILES_PER_PICK);
  const now = Date.now();
  const added: UploadItem[] = list.map((file, i) => {
    const id = crypto.randomUUID();
    jobs.set(id, {
      file,
      userId: opts.userId,
      autoLink: opts.markerId ? null : opts.autoLinkMarkers ?? null,
      photoId: crypto.randomUUID(),
      attempted: new Set(),
    });
    return {
      id,
      tripId: opts.tripId,
      markerId: opts.markerId ?? null,
      fileName: file.name,
      previewUrl: URL.createObjectURL(file),
      status: "queued",
      progress: 0,
      createdAt: now + i,
    };
  });
  items = [...items, ...added];
  emit();
  pump();
  return { added: added.length, skipped: Array.from(files).length - added.length };
}

export function retryUpload(id: string) {
  if (!jobs.has(id)) return;
  patch(id, { status: "queued", progress: 0, error: undefined });
  pump();
}

export function retryAllFailed(tripId: string) {
  items.filter((it) => it.tripId === tripId && it.status === "error").forEach((it) => retryUpload(it.id));
}

/** 실패한 업로드를 목록에서 뺀다 */
export function dismissUpload(id: string) {
  const it = items.find((x) => x.id === id);
  if (!it || (it.status !== "error" && it.status !== "done")) return;
  if (it.status === "error" && it.previewUrl) URL.revokeObjectURL(it.previewUrl);
  const job = jobs.get(id);
  if (job && it.status === "error") cleanupAttempted(job).catch(() => {});
  jobs.delete(id);
  items = items.filter((x) => x.id !== id);
  emit();
}

/** 서버 목록에 반영된 완료 항목 정리 */
export function settleUploads(rowIds: Set<string>) {
  const before = items.length;
  items = items.filter((it) => !(it.status === "done" && it.row && rowIds.has(it.row.id)));
  if (items.length !== before) emit();
}

// ---------- 수정·삭제 ----------

export async function updatePhoto(id: string, patchRow: Partial<Pick<MarkerPhoto, "caption" | "marker_id">>) {
  const supabase = createClient();
  const { error } = await supabase.from("marker_photos").update(patchRow).eq("id", id);
  if (error) throw error;
}

/** 파일을 먼저 지우고 성공했을 때만 행을 지운다 (행만 남으면 다시 지울 수 있지만, 파일만 남으면 찾을 수 없다) */
export async function deletePhotos(rows: Pick<MarkerPhoto, "id" | "path" | "thumb_path">[]) {
  if (!rows.length) return;
  const supabase = createClient();
  const paths = rows.flatMap((r) => (r.thumb_path ? [r.path, r.thumb_path] : [r.path]));
  const { error: storageError } = await supabase.storage.from(PHOTO_BUCKET).remove(paths);
  if (storageError) throw storageError;
  const { error } = await supabase
    .from("marker_photos")
    .delete()
    .in(
      "id",
      rows.map((r) => r.id)
    );
  if (error) throw error;
  rows.forEach((r) => {
    const url = previewByRow.get(r.id);
    if (url) URL.revokeObjectURL(url);
    previewByRow.delete(r.id);
  });
}
