"use client";

import { useMemo } from "react";
import { useTripPhotos, type TripPhoto } from "@/hooks/use-trip-photos";

export { PHOTO_BUCKET } from "@/lib/photo-upload";

export type PhotoWithUrl = TripPhoto & { url: string };

/** 여행방 전체 또는 특정 마커의 사진 + 원본 URL (최신순) */
export function useMarkerPhotos(tripId: string, markerId?: string) {
  const { photos: all } = useTripPhotos(tripId, { eagerFull: true });
  const photos = useMemo(
    () =>
      all
        .filter((p): p is PhotoWithUrl => Boolean(p.url) && (!markerId || p.marker_id === markerId))
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1)),
    [all, markerId]
  );
  return { photos };
}
