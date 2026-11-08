"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useState } from "react";
import { AdvancedMarker, useMap } from "@vis.gl/react-google-maps";
import { formatDistanceToNowStrict } from "date-fns";
import { ko } from "date-fns/locale";
import { Flag, X } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { useTrip } from "@/components/trip/trip-provider";
import { useLocationSharing } from "@/components/location/location-provider";
import { useLiveQuery } from "@/hooks/use-live-query";
import { createClient } from "@/lib/supabase/client";
import type { MeetingPoint } from "@/types/db";
export function useMeetingPoint() {
    const { trip } = useTrip();
    const supabase = createClient();
    return useLiveQuery<MeetingPoint | null>(`meeting:${trip.id}`, async () => {
        const { data, error } = await supabase.from("meeting_points").select("*").eq("trip_id", trip.id).maybeSingle();
        if (error)
            throw error;
        return data as MeetingPoint | null;
    }, [{ table: "meeting_points", filter: `trip_id=eq.${trip.id}` }], null);
}
/** 지도 위 멤버 위치 아바타 + 합류 핀 */
export function LocationOverlay() {
    const translateUI = useTranslation();
    const { memberById, me } = useTrip();
    const { locations, myLocation } = useLocationSharing();
    const { data: meeting } = useMeetingPoint();
    const [showMeeting, setShowMeeting] = useState(false);
    return (<>
      {translateUI(myLocation && (<AdvancedMarker position={{ lat: myLocation.lat, lng: myLocation.lng }} zIndex={900}>
          <div className="relative flex h-6 w-6 items-center justify-center">
            <span className="absolute h-6 w-6 animate-ping rounded-full bg-secondary/40"/>
            <span className="h-4 w-4 rounded-full border-[3px] border-white bg-secondary shadow"/>
          </div>
        </AdvancedMarker>))}
      {translateUI(locations.map((l) => {
            const m = memberById(l.user_id);
            return (<AdvancedMarker key={l.user_id} position={{ lat: l.lat, lng: l.lng }} zIndex={950} title={translateUI(m?.profile?.display_name ?? "")}>
            <div className="flex flex-col items-center">
              <UserAvatar id={l.user_id} name={m?.profile?.display_name} src={m?.profile?.avatar_url} size={40} className="shadow-lg ring-[3px]"/>
              <span className="mt-0.5 rounded-md bg-white/95 px-1.5 text-[10px] font-bold shadow">
                {translateUI(m?.profile?.display_name ?? "멤버")} · {translateUI(formatDistanceToNowStrict(new Date(l.updated_at), { locale: ko }))}{translateUI("전")}</span>
            </div>
          </AdvancedMarker>);
        }))}
      {translateUI(meeting && (<AdvancedMarker position={{ lat: meeting.lat, lng: meeting.lng }} zIndex={980} onClick={() => setShowMeeting((v) => !v)}>
          <div className="flex flex-col items-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-white bg-accent text-white shadow-lg">
              <Flag className="h-5 w-5"/>
            </div>
            <span className="mt-0.5 max-w-[140px] truncate rounded-md bg-accent px-2 py-0.5 text-[11px] font-bold text-white shadow">
              {translateUI(meeting.label || "여기서 만나요")}
              {translateUI(showMeeting && meeting.created_by && ` · ${meeting.created_by === me.id ? "나" : memberById(meeting.created_by)?.profile?.display_name ?? ""}`)}
            </span>
          </div>
        </AdvancedMarker>))}
    </>);
}
/** 지도 중앙에 합류 핀 꽂기 */
export function MeetingPinButton() {
    const translateUI = useTranslation();
    const map = useMap();
    const { trip, me } = useTrip();
    const { data: meeting, setData } = useMeetingPoint();
    const supabase = createClient();
    const place = async () => {
        const c = map?.getCenter();
        if (!c)
            return;
        const label = window.prompt(translateUI("합류 장소 이름 (선택)"), translateUI("여기서 만나요")) ?? null;
        if (label === null)
            return;
        const row = { trip_id: trip.id, lat: c.lat(), lng: c.lng(), label: label.trim() || "여기서 만나요", created_by: me.id, created_at: new Date().toISOString() };
        const { error } = await supabase.from("meeting_points").upsert(row, { onConflict: "trip_id" });
        if (error)
            return toast.error(translateUI("합류 핀을 꽂지 못했어요."));
        setData({ ...row, meet_at: null });
        toast.success(translateUI("지도 중앙에 합류 핀을 꽂았어요."));
    };
    const clear = async () => {
        setData(null);
        await supabase.from("meeting_points").delete().eq("trip_id", trip.id);
    };
    if (meeting) {
        return (<Button variant="glass" className="h-12 rounded-full px-4 text-[13px] font-bold" onClick={clear}>
        <X className="text-accent"/>{translateUI("합류 핀 해제")}</Button>);
    }
    return (<Button variant="glass" className="h-12 rounded-full px-4 text-[13px] font-bold" onClick={place}>
      <Flag className="text-accent"/>{translateUI("여기서 만나자")}</Button>);
}
