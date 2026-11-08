"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useTrip } from "@/components/trip/trip-provider";
import { formatDate, tripDays } from "@/lib/date";
export function DateTagSelect({ value, onChange, id }: {
    value: string | null;
    onChange: (v: string | null) => void;
    id?: string;
}) {
    const translateUI = useTranslation();
    const { trip } = useTrip();
    const days = tripDays(trip.start_date, trip.end_date);
    return (<select id={id} className="field" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">{translateUI("날짜 미정")}</option>
      {translateUI(days.map((d, i) => (<option key={d} value={d}>
          Day {translateUI(i + 1)} · {translateUI(formatDate(d))}
        </option>)))}
    </select>);
}
