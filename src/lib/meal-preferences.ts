import type { ScheduleItem, Trip } from "@/types/db";

export const MEALS = ["breakfast", "lunch", "dinner"] as const;
export type Meal = (typeof MEALS)[number];
export const DEFAULT_MEALS: Meal[] = ["lunch", "dinner"];

type MealTrip = Pick<Trip, "meal_slots" | "meal_slots_enabled" | "meal_slots_by_day">;

/** 모든 날 기본값 */
export function mealPreferences(trip: MealTrip) {
  return { enabled: trip.meal_slots_enabled ?? true, meals: (trip.meal_slots ?? DEFAULT_MEALS) as Meal[] };
}

/** 그날 적용되는 끼니와, 그날만 따로 정했는지 여부 */
export function mealsForDay(trip: MealTrip, date: string): { meals: Meal[]; custom: boolean } {
  const byDay = trip.meal_slots_by_day ?? {};
  if (Object.prototype.hasOwnProperty.call(byDay, date)) {
    return { meals: (byDay[date] ?? []).filter((m): m is Meal => (MEALS as readonly string[]).includes(m)), custom: true };
  }
  const base = mealPreferences(trip);
  return { meals: base.enabled ? base.meals : [], custom: false };
}

export function showMealItem(item: ScheduleItem, meals: readonly Meal[]) {
  if (!MEALS.includes(item.type as Meal)) return true;
  // 직접 입력한 식당 정보는 끼니를 꺼도 보존한다
  const filled = Boolean(item.marker_id || item.flight_id || item.title?.trim() || item.tabelog_url || item.tabelog_score != null || item.tabelog_budget?.trim());
  return filled || meals.includes(item.type as Meal);
}
