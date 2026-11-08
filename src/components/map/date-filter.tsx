"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useTrip } from "@/components/trip/trip-provider";
import { formatDate, tripDays } from "@/lib/date";
import { dayColor } from "@/lib/geo";
import { cn } from "@/lib/utils";
const base = "flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold shadow-[0_4px_12px_-4px_rgba(15,18,34,0.25)] ring-1 transition-all duration-200 active:scale-95";
export function DateFilter() {
    const translateUI = useTranslation();
    const { trip, dateFilter, setDateFilter } = useTrip();
    const days = tripDays(trip.start_date, trip.end_date);
    return (<div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 pt-0.5">
      <button type="button" onClick={() => setDateFilter(null)} className={cn(base, dateFilter === null ? "bg-ink text-white ring-ink" : "glass text-ink ring-black/5")}>{translateUI("전체")}</button>
      {translateUI(days.map((d, i) => {
            const active = dateFilter === d;
            return (<button key={d} type="button" onClick={() => setDateFilter(active ? null : d)} className={cn(base, active ? "text-white ring-transparent" : "glass text-ink ring-black/5")} style={active ? { backgroundColor: "#0F1222" } : undefined}>
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: dayColor(i) }}/>
            Day {translateUI(i + 1)}
            <span className={cn("font-semibold", active ? "text-white/60" : "text-ink-muted")}>{translateUI(formatDate(d, "M.d"))}</span>
          </button>);
        }))}
      <button type="button" onClick={() => setDateFilter("none")} className={cn(base, dateFilter === "none" ? "bg-ink text-white ring-ink" : "glass text-ink-muted ring-black/5")}>{translateUI("날짜 미정")}</button>
    </div>);
}
