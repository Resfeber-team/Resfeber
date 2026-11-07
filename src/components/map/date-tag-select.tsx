"use client";

import { useTrip } from "@/components/trip/trip-provider";
import { formatDate, tripDays } from "@/lib/date";

export function DateTagSelect({ value, onChange, id }: { value: string | null; onChange: (v: string | null) => void; id?: string }) {
  const { trip } = useTrip();
  const days = tripDays(trip.start_date, trip.end_date);
  return (
    <select
      id={id}
      className="field"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
    >
      <option value="">날짜 미정</option>
      {days.map((d, i) => (
        <option key={d} value={d}>
          Day {i + 1} · {formatDate(d)}
        </option>
      ))}
    </select>
  );
}
