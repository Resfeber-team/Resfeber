import { Bed, Coffee, ForkKnife, MapPin, Plane, Sun, type AppIcon } from "@/components/icons";
import type { ScheduleItem, ScheduleType } from "@/types/db";

export const MEAL_TYPES: ScheduleType[] = ["breakfast", "lunch", "dinner"];

export const SCHEDULE_META: Record<ScheduleType, { label: string; emoji: string; icon: AppIcon; color: string }> = {
  spot: { label: "장소", emoji: "📍", icon: MapPin, color: "#6366F1" },
  flight: { label: "항공편", emoji: "✈️", icon: Plane, color: "#0284C7" },
  checkin: { label: "숙소 체크인", emoji: "🏨", icon: Bed, color: "#A855F7" },
  breakfast: { label: "아침", emoji: "🍳", icon: Coffee, color: "#F79009" },
  lunch: { label: "점심", emoji: "🍜", icon: Sun, color: "#F43F5E" },
  dinner: { label: "저녁", emoji: "🍽️", icon: ForkKnife, color: "#E11D48" },
};

export function isMeal(type: ScheduleType) {
  return MEAL_TYPES.includes(type);
}

export function sortItems(items: ScheduleItem[]) {
  return [...items].sort((a, b) => a.order_index - b.order_index || (a.time ?? "99").localeCompare(b.time ?? "99"));
}

export function sortByTime(items: ScheduleItem[]) {
  const typeRank: Record<ScheduleType, number> = { flight: 0, checkin: 1, breakfast: 2, spot: 3, lunch: 3, dinner: 3 };
  return [...items].sort((a, b) => {
    const t = (a.time ?? "99:99").localeCompare(b.time ?? "99:99");
    return t !== 0 ? t : typeRank[a.type] - typeRank[b.type];
  });
}

/** 새 항목을 시간 기준으로 끼워 넣을 위치를 찾는다 */
export function insertByTime(items: ScheduleItem[], item: ScheduleItem) {
  const sorted = sortItems(items);
  if (!item.time) return [...sorted, item];
  const idx = sorted.findIndex((x) => x.time && x.time > item.time!);
  if (idx === -1) return [...sorted, item];
  return [...sorted.slice(0, idx), item, ...sorted.slice(idx)];
}

/** order_index를 10 간격으로 다시 매기고 바뀐 항목만 반환 */
export function renumber(items: ScheduleItem[]) {
  const next = items.map((it, i) => ({ ...it, order_index: (i + 1) * 10 }));
  const changed = next.filter((it, i) => items[i].order_index !== it.order_index);
  return { next, changed };
}

export function tabelogSearchUrl(area: string, keyword: string) {
  const params = new URLSearchParams({ vs: "1", sa: area, sk: keyword });
  return `https://tabelog.com/kr/rstLst/?${params.toString()}`;
}
