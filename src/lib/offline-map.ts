import catalog from "@/lib/offline-regions.json";
import { SUPABASE_URL } from "@/lib/env";

export type OfflineRegion = { id: string; name: string; bbox: [number, number, number, number]; bytes: number };

const CACHE = "rf-offline-maps";
export const OFFLINE_MAX_ZOOM = catalog.maxzoom;
export const OFFLINE_REGIONS = catalog.regions as OfflineRegion[];

export function regionUrl(region: OfflineRegion) {
  return `${SUPABASE_URL}/storage/v1/object/public/offline-maps/${region.id}-${catalog.version}.pmtiles`;
}

/** 좌표가 들어가는 지역 (여행지 중심 기준) */
export function regionAt(lat: number | null | undefined, lng: number | null | undefined) {
  if (lat == null || lng == null) return null;
  return OFFLINE_REGIONS.find(({ bbox: [w, s, e, n] }) => lng >= w && lng <= e && lat >= s && lat <= n) ?? null;
}

const supported = () => typeof window !== "undefined" && "caches" in window;

/** 저장된 지역 지도 파일 (없으면 null) */
export async function savedRegionFile(region: OfflineRegion): Promise<File | null> {
  if (!supported()) return null;
  try {
    const res = await (await caches.open(CACHE)).match(regionUrl(region));
    if (!res) return null;
    return new File([await res.blob()], `${region.id}.pmtiles`);
  } catch {
    return null;
  }
}

export async function isRegionSaved(region: OfflineRegion) {
  if (!supported()) return false;
  try {
    return Boolean(await (await caches.open(CACHE)).match(regionUrl(region)));
  } catch {
    return false;
  }
}

/** 지역 지도를 받아 저장한다. 이전 버전 파일은 지운다. */
export async function downloadRegion(region: OfflineRegion, onProgress: (ratio: number) => void, signal?: AbortSignal) {
  if (!supported()) throw new Error("unsupported");
  const url = regionUrl(region);
  const res = await fetch(url, { signal, cache: "no-store" });
  if (!res.ok || !res.body) throw new Error(`download ${res.status}`);
  const total = Number(res.headers.get("content-length")) || region.bytes || 0;
  const reader = res.body.getReader();
  const chunks: BlobPart[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    if (total) onProgress(Math.min(loaded / total, 1));
  }
  // 브라우저가 저장 공간을 임의로 비우지 않게 요청 (거절돼도 저장은 진행)
  await navigator.storage?.persist?.().catch(() => false);
  const cache = await caches.open(CACHE);
  await cache.put(url, new Response(new Blob(chunks), { headers: { "Content-Type": "application/vnd.pmtiles" } }));
  for (const key of await cache.keys()) {
    if (key.url.includes(`/offline-maps/${region.id}-`) && key.url !== url) await cache.delete(key);
  }
  onProgress(1);
}

export async function deleteRegion(region: OfflineRegion) {
  if (!supported()) return;
  const cache = await caches.open(CACHE);
  for (const key of await cache.keys()) {
    if (key.url.includes(`/offline-maps/${region.id}-`)) await cache.delete(key);
  }
}
