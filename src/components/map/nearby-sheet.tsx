"use client";
import { getClientLanguage } from "@/lib/i18n/client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useState } from "react";
import { useMap, useMapsLibrary } from "@vis.gl/react-google-maps";
import { Check, Plus, Star } from "@/components/icons";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { useTrip } from "@/components/trip/trip-provider";
import { guessCategory } from "@/lib/place-category";
import { distanceKm } from "@/lib/transport-passes";
import { createClient } from "@/lib/supabase/client";
import type { Marker, MarkerCategory } from "@/types/db";
import type { FoundPlace } from "@/components/map/place-search";
const FILTERS: {
    key: string;
    label: string;
    types: string[];
}[] = [
    { key: "food", label: "🍜 맛집", types: ["restaurant"] },
    { key: "cafe", label: "☕ 카페", types: ["cafe"] },
    { key: "sight", label: "📸 관광지", types: ["tourist_attraction", "museum", "park"] },
    { key: "store", label: "🏪 편의점", types: ["convenience_store"] },
    { key: "shopping", label: "🛍 쇼핑", types: ["shopping_mall", "department_store"] },
];
type Result = {
    id: string;
    name: string;
    address: string | null;
    lat: number;
    lng: number;
    rating: number | null;
    count: number | null;
    types: string[];
    photo: string | null;
};
export function NearbySheet({ open, onOpenChange, center, centerName, onDetails, }: {
    open: boolean;
    onOpenChange: (o: boolean) => void;
    center: {
        lat: number;
        lng: number;
    } | null;
    centerName?: string;
    onDetails?: (p: FoundPlace) => void;
}) {
    const translateUI = useTranslation();
    const { trip, me, markers, setMarkers } = useTrip();
    const places = useMapsLibrary("places");
    const map = useMap();
    const [filter, setFilter] = useState(FILTERS[0].key);
    const [results, setResults] = useState<Result[]>([]);
    const [loading, setLoading] = useState(false);
    useEffect(() => {
        if (!open || !places || !center)
            return;
        let alive = true;
        setLoading(true);
        const f = FILTERS.find((x) => x.key === filter)!;
        places.Place.searchNearby({
            fields: ["id", "displayName", "formattedAddress", "location", "rating", "userRatingCount", "types", "photos"],
            locationRestriction: { center, radius: 1000 },
            includedTypes: f.types,
            maxResultCount: 15,
            rankPreference: places.SearchNearbyRankPreference.POPULARITY,
            language: getClientLanguage(),
        })
            .then(({ places: found }) => {
            if (!alive)
                return;
            setResults(found
                .filter((p) => p.location)
                .map((p) => ({
                id: p.id,
                name: p.displayName ?? "",
                address: p.formattedAddress ?? null,
                lat: p.location!.lat(),
                lng: p.location!.lng(),
                rating: p.rating ?? null,
                count: p.userRatingCount ?? null,
                types: p.types ?? [],
                photo: (() => {
                    try {
                        return p.photos?.[0]?.getURI({ maxWidth: 400, maxHeight: 300 }) ?? null;
                    }
                    catch {
                        return null;
                    }
                })(),
            })));
        })
            .catch(() => alive && setResults([]))
            .finally(() => alive && setLoading(false));
        return () => {
            alive = false;
        };
    }, [open, places, center, filter]);
    const added = (id: string) => markers.some((m) => m.place_id === id);
    const add = async (r: Result) => {
        const category: MarkerCategory = guessCategory(r.types);
        const { data, error } = await createClient()
            .from("markers")
            .insert({ trip_id: trip.id, created_by: me.id, name: r.name, category, lat: r.lat, lng: r.lng, place_id: r.id, address: r.address })
            .select()
            .single();
        if (error || !data)
            return toast.error(translateUI("추가하지 못했어요."));
        setMarkers((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data as Marker]));
        toast.success(translateUI(`${r.name}을(를) 지도에 추가했어요.`));
    };
    return (<BottomSheet open={open} onOpenChange={onOpenChange} title={translateUI("근처 추천")} description={translateUI(centerName ? `${centerName} 주변 1km` : "지도 중심 주변 1km")}>
      <div className="no-scrollbar -mx-5 mb-4 flex gap-2 overflow-x-auto px-5">
        {translateUI(FILTERS.map((f) => (<Chip key={f.key} selected={filter === f.key} onClick={() => setFilter(f.key)}>
            {translateUI(f.label)}
          </Chip>)))}
      </div>
      {translateUI(loading ? (<ul aria-busy="true" aria-label={translateUI("추천 장소 불러오는 중")} className="flex flex-col">
          {[0, 1, 2, 3].map((i) => (<li key={i} className="flex items-center gap-3 py-3">
              <span className="h-[72px] w-[72px] shrink-0 animate-pulse rounded-2xl bg-fill"/>
              <span className="flex-1 space-y-2">
                <span className="block h-4 w-2/3 animate-pulse rounded bg-fill"/>
                <span className="block h-3 w-1/3 animate-pulse rounded bg-fill"/>
              </span>
            </li>))}
        </ul>) : results.length === 0 ? (<p className="py-10 text-center text-sm text-ink-muted">{translateUI("주변에 추천할 장소가 없어요.")}</p>) : (<ul className="flex flex-col">
          {translateUI(results.map((r) => (<li key={r.id} className="flex items-center gap-3 border-b border-border/60 py-3 last:border-0">
              <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => {
                    map?.panTo({ lat: r.lat, lng: r.lng });
                    map?.setZoom(17);
                    if (onDetails) {
                        onOpenChange(false);
                        onDetails({
                            id: r.id,
                            name: r.name,
                            address: r.address,
                            lat: r.lat,
                            lng: r.lng,
                            rating: r.rating,
                            ratingCount: r.count,
                            types: r.types,
                            typeLabel: null,
                            photoUrl: r.photo,
                            priceLevel: null,
                        });
                    }
                }}>
                <span className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl bg-fill">
                  {r.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.photo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-center" onError={(e) => { e.currentTarget.style.display = "none"; }}/>) : (<span className="flex h-full w-full items-center justify-center text-2xl" aria-hidden>{FILTERS.find((f) => f.key === filter)?.label.split(" ")[0]}</span>)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{translateUI(r.name)}</span>
                  <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-muted">
                    {translateUI(r.rating != null && (<span className="inline-flex items-center gap-0.5 font-semibold text-ink">
                        <Star weight="fill" className="h-3 w-3 text-accent"/>
                        {translateUI(r.rating.toFixed(1))}
                        <span className="font-normal text-ink-muted">({translateUI(r.count?.toLocaleString() ?? 0)})</span>
                      </span>))}
                    {translateUI(center && <span>{translateUI(Math.round(distanceKm(center, r) * 1000))}m</span>)}
                  </span>
                  {r.address && <span className="mt-0.5 block truncate text-xs text-ink-subtle">{translateUI(r.address)}</span>}
                </span>
              </button>
              {translateUI(added(r.id) ? (<span className="flex h-10 w-10 items-center justify-center text-success" aria-label={translateUI("추가됨")}>
                  <Check className="h-5 w-5"/>
                </span>) : (<Button size="sm" variant="soft" onClick={() => add(r)}>
                  <Plus />{translateUI("추가")}</Button>))}
            </li>)))}
        </ul>))}
    </BottomSheet>);
}
