"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { useTrip } from "@/components/trip/trip-provider";
import { createClient } from "@/lib/supabase/client";
export type MemberLocation = {
    user_id: string;
    lat: number;
    lng: number;
    accuracy: number;
    updated_at: string;
};
export type LocationPrefs = {
    enabled: boolean;
    intervalSec: 10 | 30 | 60;
};
type Ctx = {
    prefs: LocationPrefs;
    setPrefs: (p: Partial<LocationPrefs>) => void;
    locations: MemberLocation[];
    myLocation: MemberLocation | null;
    error: string | null;
};
const LocationContext = createContext<Ctx | null>(null);
const DEFAULT_PREFS: LocationPrefs = { enabled: false, intervalSec: 30 };
function loadPrefs(tripId: string): LocationPrefs {
    try {
        const raw = localStorage.getItem(`rf:location:${tripId}`);
        return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
    }
    catch {
        return DEFAULT_PREFS;
    }
}
export function LocationSharingProvider({ children }: {
    children: React.ReactNode;
}) {
    const translateUI = useTranslation();
    const { trip, me } = useTrip();
    const [prefs, setPrefsState] = useState<LocationPrefs>(DEFAULT_PREFS);
    const [locations, setLocations] = useState<MemberLocation[]>([]);
    const [myLocation, setMyLocation] = useState<MemberLocation | null>(null);
    const [error, setError] = useState<string | null>(null);
    const channelRef = useRef<RealtimeChannel | null>(null);
    const lastSent = useRef(0);
    useEffect(() => setPrefsState(loadPrefs(trip.id)), [trip.id]);
    const setPrefs = useCallback((p: Partial<LocationPrefs>) => setPrefsState((prev) => {
        const next = { ...prev, ...p };
        try {
            localStorage.setItem(`rf:location:${trip.id}`, JSON.stringify(next));
        }
        catch {
            // 저장 실패는 무시
        }
        return next;
    }), [trip.id]);
    // 여행방 presence 채널: 다른 멤버 위치 수신
    useEffect(() => {
        const supabase = createClient();
        const channel = supabase.channel(`location:${trip.id}`, { config: { presence: { key: me.id } } });
        channel.on("presence", { event: "sync" }, () => {
            const state = channel.presenceState<MemberLocation>();
            const list = Object.values(state)
                .map((entries) => entries[entries.length - 1])
                .filter((l) => Boolean(l && Number.isFinite(l.lat)) && l.user_id !== me.id);
            setLocations(list);
        });
        channel.subscribe();
        channelRef.current = channel;
        return () => {
            channelRef.current = null;
            supabase.removeChannel(channel);
        };
    }, [trip.id, me.id]);
    // 내 위치 전송 (설정한 간격으로만 전송해 배터리 소모를 줄임)
    useEffect(() => {
        if (!prefs.enabled) {
            channelRef.current?.untrack();
            setMyLocation(null);
            return;
        }
        if (!navigator.geolocation) {
            setError("이 기기에서는 위치를 사용할 수 없어요.");
            return;
        }
        lastSent.current = 0;
        const send = (pos: GeolocationPosition) => {
            const loc: MemberLocation = {
                user_id: me.id,
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
                accuracy: pos.coords.accuracy,
                updated_at: new Date().toISOString(),
            };
            // 같은 자리에서 오는 잦은 위치 콜백은 화면을 다시 그리지 않는다
            setMyLocation((prev) => prev && Math.abs(prev.lat - loc.lat) < 0.00003 && Math.abs(prev.lng - loc.lng) < 0.00003 && Date.parse(loc.updated_at) - Date.parse(prev.updated_at) < 15000 ? prev : loc);
            setError((prev) => (prev === null ? prev : null));
            const now = Date.now();
            if (now - lastSent.current >= prefs.intervalSec * 1000) {
                lastSent.current = now;
                channelRef.current?.track(loc);
            }
        };
        const id = navigator.geolocation.watchPosition(send, (e) => setError(e.code === e.PERMISSION_DENIED ? "위치 권한이 거부됐어요." : "위치를 가져오지 못했어요."), { enableHighAccuracy: prefs.intervalSec <= 10, maximumAge: prefs.intervalSec * 1000, timeout: 20000 });
        return () => navigator.geolocation.clearWatch(id);
    }, [prefs.enabled, prefs.intervalSec, me.id]);
    const value = useMemo(() => ({ prefs, setPrefs, locations, myLocation, error }), [prefs, setPrefs, locations, myLocation, error]);
    return <LocationContext.Provider value={value}>{translateUI(children)}</LocationContext.Provider>;
}
export function useLocationSharing() {
    const ctx = useContext(LocationContext);
    if (!ctx)
        throw new Error("useLocationSharing must be used within LocationSharingProvider");
    return ctx;
}
