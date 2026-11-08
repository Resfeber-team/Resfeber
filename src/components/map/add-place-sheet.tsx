"use client";
import { getClientLanguage } from "@/lib/i18n/client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useRef, useState } from "react";
import { useMap, useMapsLibrary } from "@vis.gl/react-google-maps";
import { Crosshair, Loader2, MapPin, Search, X } from "@/components/icons";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { useTrip } from "@/components/trip/trip-provider";
import { CategoryPicker } from "@/components/map/category-picker";
import { DateTagSelect } from "@/components/map/date-tag-select";
import { guessCategory } from "@/lib/place-category";
import { createClient } from "@/lib/supabase/client";
import type { Marker, MarkerCategory } from "@/types/db";
type Picked = {
    name: string;
    address: string | null;
    lat: number;
    lng: number;
    placeId: string | null;
};
export type AddPlacePreset = Partial<Picked> & {
    category?: MarkerCategory;
    dateTag?: string | null;
};
type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onCreated?: (marker: Marker) => void;
    preset?: AddPlacePreset | null;
};
export function AddPlaceSheet({ open, onOpenChange, onCreated, preset }: Props) {
    const translateUI = useTranslation();
    const { trip, me, setMarkers, dateFilter } = useTrip();
    const map = useMap();
    const places = useMapsLibrary("places");
    const [query, setQuery] = useState("");
    const [suggestions, setSuggestions] = useState<google.maps.places.PlacePrediction[]>([]);
    const [searching, setSearching] = useState(false);
    const [picked, setPicked] = useState<Picked | null>(null);
    const [category, setCategory] = useState<MarkerCategory>("spot");
    const [dateTag, setDateTag] = useState<string | null>(null);
    const [memo, setMemo] = useState("");
    const [saving, setSaving] = useState(false);
    const tokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
    const searchInput = useRef<HTMLInputElement>(null);
    // 시트가 다 올라온 뒤 포커스 (열리는 도중 키보드가 뜨며 화면이 밀리는 문제 방지)
    useEffect(() => {
        if (!open || preset?.lat != null)
            return;
        const t = setTimeout(() => searchInput.current?.focus({ preventScroll: true }), 380);
        return () => clearTimeout(t);
    }, [open, preset]);
    useEffect(() => {
        if (!open)
            return;
        setQuery("");
        setSuggestions([]);
        setMemo("");
        setCategory(preset?.category ?? "spot");
        setDateTag(preset?.dateTag ?? (dateFilter && dateFilter !== "none" ? dateFilter : null));
        if (preset?.lat != null && preset?.lng != null) {
            setPicked({
                name: preset.name ?? "",
                address: preset.address ?? null,
                lat: preset.lat,
                lng: preset.lng,
                placeId: preset.placeId ?? null,
            });
        }
        else {
            setPicked(null);
        }
        tokenRef.current = places ? new places.AutocompleteSessionToken() : null;
    }, [open, places, preset, dateFilter]);
    useEffect(() => {
        if (!places || !query.trim() || picked) {
            setSuggestions([]);
            return;
        }
        let cancelled = false;
        setSearching(true);
        const timer = setTimeout(async () => {
            try {
                const center = map?.getCenter();
                const { suggestions: result } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
                    input: query,
                    sessionToken: tokenRef.current ?? undefined,
                    language: getClientLanguage(),
                    ...(center ? { locationBias: { center, radius: 30000 } } : {}),
                });
                if (!cancelled) {
                    setSuggestions(result.map((s) => s.placePrediction).filter((p): p is google.maps.places.PlacePrediction => Boolean(p)));
                }
            }
            catch {
                if (!cancelled)
                    setSuggestions([]);
            }
            finally {
                if (!cancelled)
                    setSearching(false);
            }
        }, 250);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [query, places, map, picked]);
    const selectPrediction = async (prediction: google.maps.places.PlacePrediction) => {
        try {
            const place = prediction.toPlace();
            await place.fetchFields({ fields: ["displayName", "formattedAddress", "location", "types"] });
            if (!place.location)
                throw new Error("no location");
            setPicked({
                name: place.displayName ?? prediction.mainText?.text ?? prediction.text.text,
                address: place.formattedAddress ?? null,
                lat: place.location.lat(),
                lng: place.location.lng(),
                placeId: place.id,
            });
            setCategory(guessCategory(place.types));
            setSuggestions([]);
            map?.panTo(place.location);
        }
        catch {
            toast.error(translateUI("장소 정보를 불러오지 못했어요."));
        }
    };
    const useMapCenter = () => {
        const center = map?.getCenter();
        if (!center)
            return;
        setPicked({ name: query.trim(), address: null, lat: center.lat(), lng: center.lng(), placeId: null });
        setCategory("other");
    };
    const save = async () => {
        if (!picked || !picked.name.trim()) {
            toast.error(translateUI("장소 이름을 입력해 주세요."));
            return;
        }
        setSaving(true);
        const { data, error } = await createClient()
            .from("markers")
            .insert({
            trip_id: trip.id,
            created_by: me.id,
            name: picked.name.trim(),
            category,
            lat: picked.lat,
            lng: picked.lng,
            place_id: picked.placeId,
            address: picked.address,
            memo: memo.trim() || null,
            date_tag: dateTag,
        })
            .select()
            .single();
        setSaving(false);
        if (error || !data) {
            toast.error(translateUI("장소를 저장하지 못했어요."));
            return;
        }
        setMarkers((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data as Marker]));
        toast.success(translateUI(`${data.name}을(를) 지도에 추가했어요.`));
        onCreated?.(data as Marker);
        onOpenChange(false);
    };
    return (<BottomSheet open={open} onOpenChange={onOpenChange} title={translateUI("장소 추가")}>
      {translateUI(!picked ? (<div className="flex flex-col gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted"/>
            <Input ref={searchInput} className="pl-11" placeholder={translateUI("장소, 식당, 역 이름 검색")} value={query} onChange={(e) => setQuery(e.target.value)}/>
            {translateUI(searching && <Loader2 className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin text-ink-muted"/>)}
          </div>
          {translateUI(!places && <p className="text-sm text-ink-muted">{translateUI("장소 검색을 불러오는 중이에요…")}</p>)}
          <ul className="flex flex-col">
            {translateUI(suggestions.map((s) => (<li key={s.placeId}>
                <button type="button" onClick={() => selectPrediction(s)} className="flex min-h-touch w-full items-start gap-3 rounded-xl px-2 py-3 text-left active:bg-surface">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-secondary"/>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{translateUI(s.mainText?.text ?? s.text.text)}</span>
                    {translateUI(s.secondaryText && <span className="block truncate text-xs text-ink-muted">{translateUI(s.secondaryText.text)}</span>)}
                  </span>
                </button>
              </li>)))}
          </ul>
          <Button variant="soft" onClick={useMapCenter}>
            <Crosshair />{translateUI("지도 중앙 위치로 직접 추가")}</Button>
        </div>) : (<div className="flex flex-col gap-5">
          <div className="flex items-start gap-3 rounded-2xl bg-surface p-3">
            <MapPin className="mt-1 h-5 w-5 shrink-0 text-primary"/>
            <div className="min-w-0 flex-1">
              <Input aria-label={translateUI("장소 이름")} className="h-10 border-transparent bg-transparent px-0 text-base font-bold focus-visible:ring-0" placeholder={translateUI("장소 이름")} value={picked.name} onChange={(e) => setPicked({ ...picked, name: e.target.value })}/>
              {translateUI(picked.address && <p className="truncate text-xs text-ink-muted">{translateUI(picked.address)}</p>)}
            </div>
            {translateUI(!preset?.lat && (<Button variant="ghost" size="icon" aria-label={translateUI("다시 검색")} onClick={() => setPicked(null)}>
                <X />
              </Button>))}
          </div>
          <div>
            <Label>{translateUI("카테고리")}</Label>
            <CategoryPicker value={category} onChange={setCategory}/>
          </div>
          <div>
            <Label htmlFor="place-date">{translateUI("날짜 (선택)")}</Label>
            <DateTagSelect id="place-date" value={dateTag} onChange={setDateTag}/>
          </div>
          <div>
            <Label htmlFor="place-memo">{translateUI("메모 (선택)")}</Label>
            <Textarea id="place-memo" placeholder={translateUI("예) 오픈런 필수, 현금만 가능")} value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={500}/>
          </div>
          <Button size="lg" onClick={save} disabled={saving}>
            {translateUI(saving ? "저장 중…" : "지도에 추가")}
          </Button>
        </div>))}
    </BottomSheet>);
}
