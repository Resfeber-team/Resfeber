import { SCHEDULE_META } from "@/lib/schedule";
import { formatDate } from "@/lib/date";
import type { ScheduleItem } from "@/types/db";

export function pollForMarkerUrl(tripId: string, markerId: string) {
  return `/trips/${tripId}/more/polls?marker=${markerId}`;
}

export function pollForMealUrl(tripId: string, item: ScheduleItem) {
  const q = `${formatDate(item.date, "M/d")} ${SCHEDULE_META[item.type].label} 어디서 먹을까?`;
  const params = new URLSearchParams({ item: item.id, q, category: "restaurant" });
  return `/trips/${tripId}/more/polls?${params.toString()}`;
}
