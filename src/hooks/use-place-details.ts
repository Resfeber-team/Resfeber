"use client";

import { useEffect, useState } from "react";
import { useMapsLibrary } from "@vis.gl/react-google-maps";
import type { Period } from "@/lib/opening-hours";

export type PlaceDetails = {
  unavailable?: boolean;
  periods: Period[] | null;
  weekdayDescriptions: string[];
  utcOffsetMinutes: number | null;
  businessStatus: string | null;
  rating: number | null;
  userRatingCount: number | null;
  googleMapsURI: string | null;
  websiteURI: string | null;
  phone: string | null;
  photos: string[];
};

const cache = new Map<string, Promise<PlaceDetails | null>>();

export function usePlaceDetails(placeId: string | null | undefined, opts: { photos?: boolean; attempt?: number } = {}) {
  const places = useMapsLibrary("places");
  const [details, setDetails] = useState<PlaceDetails | null>(null);
  const withPhotos = opts.photos ?? true;

  useEffect(() => {
    setDetails(null);
    if (!places || !placeId) return;
    const key = `${placeId}:${withPhotos}`;
    if (opts.attempt) cache.delete(key);
    if (!cache.has(key)) {
      const place = new places.Place({ id: placeId, requestedLanguage: "ko" });
      const fields = [
        "regularOpeningHours",
        "utcOffsetMinutes",
        "businessStatus",
        "rating",
        "userRatingCount",
        "googleMapsURI",
        "websiteURI",
        "nationalPhoneNumber",
      ];
      if (withPhotos) fields.push("photos");
      cache.set(
        key,
        place
          .fetchFields({ fields })
          .then(({ place: p }) => ({
            periods: (p.regularOpeningHours?.periods as unknown as Period[] | undefined) ?? null,
            weekdayDescriptions: p.regularOpeningHours?.weekdayDescriptions ?? [],
            utcOffsetMinutes: p.utcOffsetMinutes ?? null,
            businessStatus: (p.businessStatus as string | null | undefined) ?? null,
            rating: p.rating ?? null,
            userRatingCount: p.userRatingCount ?? null,
            googleMapsURI: p.googleMapsURI ?? null,
            websiteURI: p.websiteURI ?? null,
            phone: p.nationalPhoneNumber ?? null,
            photos: withPhotos ? (p.photos ?? []).slice(0, 5).map((ph) => ph.getURI({ maxWidth: 600 })) : [],
          }))
          .catch(() => {
            cache.delete(key);
            return {
              unavailable: true,
              periods: null,
              weekdayDescriptions: [],
              utcOffsetMinutes: null,
              businessStatus: null,
              rating: null,
              userRatingCount: null,
              googleMapsURI: null,
              websiteURI: null,
              phone: null,
              photos: [],
            };
          }),
      );
    }
    let alive = true;
    cache.get(key)!.then((d) => alive && setDetails(d));
    return () => {
      alive = false;
    };
  }, [places, placeId, withPhotos, opts.attempt]);

  return details;
}
