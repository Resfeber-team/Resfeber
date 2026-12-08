"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { useTranslation } from "@/components/i18n/language-provider";
import { useTrip } from "@/components/trip/trip-provider";
import { CalendarPlus, Check, MapPin, Star } from "@/components/icons";
import { applyAssistantAction } from "@/lib/assistant-actions";
import type { PlaceCard as PlaceCardData } from "@/lib/assistant-types";
import { formatDate, todayISO, tripDays } from "@/lib/date";

const FADE = { duration: 0.16, ease: [0.32, 0.72, 0, 1] } as const;

/** 비서가 추천한 장소. 지도에 저장하거나 고른 날짜 일정에 바로 넣는다. */
export function AssistantPlaceCard({ place }: { place: PlaceCardData }) {
  const translateUI = useTranslation();
  const { trip } = useTrip();
  const days = tripDays(trip.start_date, trip.end_date);
  const [saved, setSaved] = useState(Boolean(place.markerId));
  const [scheduled, setScheduled] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const proposed = { placeId: place.placeId, name: place.name, address: place.address, lat: place.lat, lng: place.lng, category: place.category };

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); }
    catch (e) { toast.error(translateUI((e as Error).message)); }
    finally { setBusy(false); }
  };
  const save = () => run(async () => {
    await applyAssistantAction(trip.id, { id: crypto.randomUUID(), kind: "add_place", place: proposed, date: null, reason: place.reason });
    setSaved(true);
    toast.success(translateUI("지도에 저장했어요."));
  });
  const schedule = (date: string) => run(async () => {
    await applyAssistantAction(trip.id, { id: crypto.randomUUID(), kind: "add_schedule", date, time: null, type: "spot", markerId: place.markerId, place: place.markerId ? null : proposed, title: place.name, reason: place.reason });
    setSaved(true);
    setScheduled(date);
    setPicking(false);
    toast.success(translateUI(`Day ${days.indexOf(date) + 1} 일정에 추가했어요.`));
  });
  const today = todayISO();
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name)}${place.placeId ? `&query_place_id=${place.placeId}` : ""}`;

  return (<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={FADE} className="overflow-hidden rounded-2xl border border-border/80 bg-white text-ink shadow-card">
      <div className="flex gap-3 p-3.5">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><MapPin weight="fill" className="h-5 w-5"/></span>
        <div className="min-w-0 flex-1">
          <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="block truncate font-bold leading-snug">{place.name}</a>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-ink-muted">
            {place.rating != null && <span className="flex items-center gap-0.5 font-semibold text-ink"><Star weight="fill" className="h-3 w-3 text-amber-400"/>{place.rating.toFixed(1)}{place.ratingCount != null && <span className="font-normal text-ink-muted">({place.ratingCount.toLocaleString()})</span>}</span>}
            {place.kind && <span>{place.kind}</span>}
            {place.openNow != null && <span className={place.openNow ? "font-semibold text-success" : "text-danger"}>{translateUI(place.openNow ? "영업 중" : "영업 종료")}</span>}
          </p>
          {place.address && <p className="mt-0.5 truncate text-xs text-ink-subtle">{place.address}</p>}
          {place.reason && <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">{place.reason}</p>}
        </div>
      </div>
      <div className="grid grid-cols-2 border-t border-border/70 text-[13px] font-semibold">
        <button type="button" disabled={saved || busy} onClick={save} className="flex min-h-11 items-center justify-center gap-1.5 text-primary disabled:text-ink-subtle">
          {saved ? <><Check className="h-4 w-4"/>{translateUI("저장됨")}</> : <><MapPin className="h-4 w-4"/>{translateUI("지도에 저장")}</>}
        </button>
        <button type="button" disabled={busy} aria-expanded={picking} onClick={() => setPicking((v) => !v)} className="flex min-h-11 items-center justify-center gap-1.5 border-l border-border/70 text-primary disabled:opacity-50">
          {scheduled ? <><Check className="h-4 w-4"/>{translateUI(`Day ${days.indexOf(scheduled) + 1}에 추가됨`)}</> : <><CalendarPlus className="h-4 w-4"/>{translateUI("일정에 추가")}</>}
        </button>
      </div>
      <AnimatePresence initial={false}>
        {picking && (<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE} className="no-scrollbar flex gap-1.5 overflow-x-auto border-t border-border/70 bg-fill/50 p-2.5">
            {days.map((d, i) => (<button type="button" key={d} disabled={busy} onClick={() => schedule(d)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 disabled:opacity-50 ${d === today ? "bg-primary text-white ring-primary" : "bg-white ring-border"}`}>
                Day {i + 1}<span className="ml-1 font-normal opacity-70">{translateUI(formatDate(d, "M/d"))}</span>
              </button>))}
          </motion.div>)}
      </AnimatePresence>
    </motion.div>);
}
