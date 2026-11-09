import type { ScheduleItem, Trip } from "@/types/db";

export const MEALS = ["breakfast", "lunch", "dinner"] as const;
export type Meal = typeof MEALS[number];
export const DEFAULT_MEALS: Meal[] = ["lunch", "dinner"];

export function mealPreferences(trip: Pick<Trip, "meal_slots" | "meal_slots_enabled">) {
  return { enabled: trip.meal_slots_enabled ?? true, meals: trip.meal_slots ?? DEFAULT_MEALS };
}

export function showMealItem(item: ScheduleItem, enabled: boolean, meals: readonly Meal[]) {
  if (!MEALS.includes(item.type as Meal)) return true;
  // 직접 입력한 식당 정보도 보존한다.
  const filled = Boolean(item.marker_id || item.flight_id || item.title?.trim() || item.tabelog_url || item.tabelog_score != null || item.tabelog_budget?.trim());
  return filled || (enabled && meals.includes(item.type as Meal));
}
