"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import Link from "next/link";
import { CalendarDays, MapPin, Users } from "@/components/icons";
import { dDay, formatRange, tripStatus } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { Trip } from "@/types/db";
const GRADIENTS = [
    "from-[#4F46E5] via-[#3B82F6] to-[#38BDF8]",
    "from-[#7C3AED] via-[#6366F1] to-[#22D3EE]",
    "from-[#0EA5E9] via-[#14B8A6] to-[#A3E635]",
    "from-[#F43F5E] via-[#FB7185] to-[#FDBA74]",
    "from-[#1E1B4B] via-[#4338CA] to-[#818CF8]",
];
function gradientFor(id: string) {
    let h = 0;
    for (let i = 0; i < id.length; i++)
        h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return GRADIENTS[h % GRADIENTS.length];
}
export function TripCard({ trip, memberCount, extra }: {
    trip: Trip;
    memberCount: number;
    extra?: React.ReactNode;
}) {
    const translateUI = useTranslation();
    const status = tripStatus(trip.start_date, trip.end_date);
    return (<Link href={`/trips/${trip.id}/map`} className={cn("press group block overflow-hidden rounded-3xl bg-white shadow-card", status === "past" && "opacity-80 saturate-[0.6]")}>
      <div className={cn("relative h-28 bg-gradient-to-br px-5 pt-4 text-white", gradientFor(trip.id))}>
        <svg className="absolute inset-0 h-full w-full opacity-30" viewBox="0 0 300 112" preserveAspectRatio="none" aria-hidden="true">
          <path d="M-10 90 C 60 40, 110 110, 170 60 S 260 20, 320 50" fill="none" stroke="white" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round"/>
        </svg>
        <div className="relative flex items-start justify-between">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold backdrop-blur">
            <MapPin weight="fill" className="h-3.5 w-3.5"/>
            {trip.destination ?? translateUI("여행지 미정")}
          </span>
          {translateUI(status === "upcoming" && <span className="rounded-full bg-white px-2.5 py-1 text-xs font-extrabold text-ink tabular">{translateUI(dDay(trip.start_date))}</span>)}
          {translateUI(status === "ongoing" && (<span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-extrabold text-success">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60"/>
                <span className="relative inline-flex h-2 w-2 rounded-full bg-success"/>
              </span>{translateUI("여행 중")}</span>))}
          {translateUI(status === "past" && <span className="rounded-full bg-black/20 px-2.5 py-1 text-xs font-semibold">{translateUI("지난 여행")}</span>)}
        </div>
      </div>
      <div className="flex items-center gap-3 px-5 py-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-bold tracking-tight">{trip.name}</p>
          <div className="mt-1 flex items-center gap-3 text-[13px] text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-4 w-4"/>
              {translateUI(formatRange(trip.start_date, trip.end_date))}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-4 w-4"/>
              {translateUI(memberCount)}{translateUI("명")}</span>
          </div>
        </div>
        {translateUI(extra)}
      </div>
    </Link>);
}
