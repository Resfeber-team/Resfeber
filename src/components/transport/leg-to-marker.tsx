"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useState } from "react";
import { Loader2, TrainFront } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BottomSheet } from "@/components/ui/sheet";
import { useTrip } from "@/components/trip/trip-provider";
import { LegRow } from "@/components/transport/leg-row";
import type { Marker, TransportLeg } from "@/types/db";
function currentPosition(): Promise<GeolocationPosition | null> {
    return new Promise((resolve) => {
        if (!navigator.geolocation)
            return resolve(null);
        navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 });
    });
}
/** 마커 상세의 "여기까지 교통비" 버튼 */
export function LegToMarkerButton({ marker }: {
    marker: Marker;
}) {
    const translateUI = useTranslation();
    const { trip, markers } = useTrip();
    const [loading, setLoading] = useState(false);
    const [leg, setLeg] = useState<TransportLeg | null>(null);
    const run = async () => {
        setLoading(true);
        const pos = await currentPosition();
        const hotel = markers.find((m) => m.category === "hotel" && m.id !== marker.id);
        const from = pos
            ? { name: "현재 위치", lat: pos.coords.latitude, lng: pos.coords.longitude }
            : hotel
                ? { name: hotel.name, lat: hotel.lat, lng: hotel.lng }
                : null;
        if (!from) {
            setLoading(false);
            return toast.error(translateUI("현재 위치를 확인할 수 없어요. 위치 권한을 허용해 주세요."));
        }
        try {
            const res = await fetch("/api/transport/leg", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ from, to: { name: marker.name, lat: marker.lat, lng: marker.lng }, currency: trip.currency }),
            });
            const data = await res.json();
            if (!res.ok)
                throw new Error(data.error);
            setLeg(data.leg);
        }
        catch (e) {
            toast.error(translateUI(e instanceof Error && e.message ? e.message : "경로를 찾지 못했어요."));
        }
        finally {
            setLoading(false);
        }
    };
    return (<>
      <Button variant="soft" onClick={run} disabled={loading}>
        {translateUI(loading ? <Loader2 className="animate-spin"/> : <TrainFront />)}{translateUI("여기까지 교통비")}</Button>
      <BottomSheet open={Boolean(leg)} onOpenChange={(o) => !o && setLeg(null)} title={translateUI("여기까지 교통비")} description={translateUI(leg ? `${leg.from.name} → ${leg.to.name}` : undefined)}>
        {translateUI(leg && <LegRow leg={leg} currency={trip.currency} showRoute={false}/>)}
      </BottomSheet>
    </>);
}
