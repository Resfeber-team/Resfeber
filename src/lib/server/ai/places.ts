import { getServerLanguage } from "@/lib/i18n/server";
import "server-only";
import { guessCategory } from "@/lib/place-category";
import type { MarkerCategory } from "@/types/db";

export type FoundPlace = {
  placeId: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  category: MarkerCategory;
  rating: number | null;
  ratingCount: number | null;
  kind: string | null;
  openNow: boolean | null;
  photoName: string | null;
  priceLevel: number | null;
};

type RawPlace = {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  rating?: number;
  userRatingCount?: number;
  types?: string[];
  primaryTypeDisplayName?: { text: string };
  currentOpeningHours?: { openNow?: boolean };
  photos?: { name: string }[];
  priceLevel?: string;
};

const PRICE: Record<string, number> = { PRICE_LEVEL_FREE: 0, PRICE_LEVEL_INEXPENSIVE: 1, PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3, PRICE_LEVEL_VERY_EXPENSIVE: 4 };

/** 사진 리소스 이름을 API 키 없이 쓸 수 있는 공개 이미지 URL로 바꾼다. */
export async function placePhotoUrl(name: string | null, signal?: AbortSignal): Promise<string | null> {
  const key = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!key || !name || !/^places\/[^/]+\/photos\/[^/]+$/.test(name)) return null;
  try {
    const res = await fetch(`https://places.googleapis.com/v1/${name}/media?maxWidthPx=640&maxHeightPx=400&skipHttpRedirect=true`, { headers: { "X-Goog-Api-Key": key }, signal, cache: "no-store" });
    if (!res.ok) return null;
    const body = (await res.json()) as { photoUri?: string };
    return body.photoUri?.startsWith("https://") ? body.photoUri : null;
  } catch {
    return null;
  }
}

const FIELDS = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.rating",
  "places.userRatingCount",
  "places.types",
  "places.primaryTypeDisplayName",
  "places.currentOpeningHours.openNow",
  "places.photos.name",
  "places.priceLevel",
].join(",");

export const placesConfigured = () => Boolean(process.env.GOOGLE_MAPS_SERVER_KEY);

/** 검색 결과 없음과 서비스 실패를 구분한다. */
export async function searchPlaces(query: string, near?: { lat: number; lng: number } | null, limit = 5, signal?: AbortSignal): Promise<FoundPlace[]> {
  const key = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!key) throw new Error("장소 검색 설정을 확인해야 해요. 잠시 후 다시 시도해 주세요.");
  if (!query.trim()) return [];
  try {
    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": FIELDS,
      },
      body: JSON.stringify({
        textQuery: query.slice(0, 120),
        languageCode: getServerLanguage(),
        pageSize: Math.min(Math.max(limit, 1), 10),
        ...(near
          ? {
              locationBias: {
                circle: {
                  center: { latitude: near.lat, longitude: near.lng },
                  radius: 8000,
                },
              },
            }
          : {}),
      }),
      signal,
      cache: "no-store",
    });
    if (!res.ok) { console.warn("Place search unavailable", {status:res.status}); throw new Error("장소 검색 서비스에 연결하지 못했어요. 잠시 후 다시 시도해 주세요."); }
    const body = (await res.json()) as { places?: RawPlace[] };
    return (body.places ?? [])
      .filter((p) => p.location && p.displayName?.text)
      .map((p) => ({
        placeId: p.id,
        name: p.displayName!.text,
        address: p.formattedAddress ?? null,
        lat: p.location!.latitude,
        lng: p.location!.longitude,
        category: guessCategory(p.types),
        rating: p.rating ?? null,
        ratingCount: p.userRatingCount ?? null,
        kind: p.primaryTypeDisplayName?.text ?? null,
        openNow: p.currentOpeningHours?.openNow ?? null,
        photoName: p.photos?.[0]?.name ?? null,
        priceLevel: p.priceLevel != null ? PRICE[p.priceLevel] ?? null : null,
      }));
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error("장소 검색 서비스에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
}
