"use client";

import { useEffect, useState } from "react";
import { useLiveQuery, unwrap } from "@/hooks/use-live-query";
import { createClient } from "@/lib/supabase/client";
import type { MarkerPhoto } from "@/types/db";

export const PHOTO_BUCKET = "marker-photos";

export type PhotoWithUrl = MarkerPhoto & { url: string };

/** 여행방 전체 또는 특정 마커의 사진 + 서명 URL */
export function useMarkerPhotos(tripId: string, markerId?: string) {
  const supabase = createClient();
  const { data: rows, setData } = useLiveQuery<MarkerPhoto[]>(
    markerId ? `photos:${markerId}` : `photos-trip:${tripId}`,
    () => {
      let q = supabase.from("marker_photos").select("*").eq("trip_id", tripId);
      if (markerId) q = q.eq("marker_id", markerId);
      return unwrap(q.order("created_at", { ascending: false }));
    },
    [{ table: "marker_photos", filter: markerId ? `marker_id=eq.${markerId}` : `trip_id=eq.${tripId}` }],
    []
  );
  const [photos, setPhotos] = useState<PhotoWithUrl[]>([]);

  useEffect(() => {
    let alive = true;
    if (rows.length === 0) {
      setPhotos([]);
      return;
    }
    supabase.storage
      .from(PHOTO_BUCKET)
      .createSignedUrls(
        rows.map((r) => r.path),
        60 * 60
      )
      .then(({ data }) => {
        if (!alive) return;
        const urls = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
        setPhotos(rows.filter((r) => urls.get(r.path)).map((r) => ({ ...r, url: urls.get(r.path)! })));
      });
    return () => {
      alive = false;
    };
  }, [rows, supabase]);

  return { photos, setRows: setData };
}
