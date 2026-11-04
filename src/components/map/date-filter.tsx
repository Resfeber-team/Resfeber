"use client";

import { Chip } from "@/components/ui/chip";
import { useTrip } from "@/components/trip/trip-provider";
import { formatDate, tripDays } from "@/lib/date";

export function DateFilter() {
  const { trip, dateFilter, setDateFilter } = useTrip();
  const days = tripDays(trip.start_date, trip.end_date);
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      <Chip selected={dateFilter === null} onClick={() => setDateFilter(null)} className="h-9 shadow-sm">
        전체
      </Chip>
      {days.map((d, i) => (
        <Chip key={d} selected={dateFilter === d} onClick={() => setDateFilter(d)} className="h-9 shadow-sm">
          Day {i + 1} · {formatDate(d, "M/d")}
        </Chip>
      ))}
      <Chip selected={dateFilter === "none"} onClick={() => setDateFilter("none")} className="h-9 shadow-sm">
        날짜 미정
      </Chip>
    </div>
  );
}
