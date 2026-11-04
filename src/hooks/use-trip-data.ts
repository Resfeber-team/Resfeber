"use client";

import { useLiveQuery, unwrap } from "@/hooks/use-live-query";
import { createClient } from "@/lib/supabase/client";
import type { Flight, ScheduleItem } from "@/types/db";

export function useFlights(tripId: string) {
  const supabase = createClient();
  return useLiveQuery<Flight[]>(
    `flights:${tripId}`,
    () => unwrap(supabase.from("flights").select("*").eq("trip_id", tripId).order("departure_time")),
    [{ table: "flights", filter: `trip_id=eq.${tripId}` }],
    []
  );
}

export function useScheduleItems(tripId: string) {
  const supabase = createClient();
  return useLiveQuery<ScheduleItem[]>(
    `schedule:${tripId}`,
    () => unwrap(supabase.from("schedule_items").select("*").eq("trip_id", tripId).order("date").order("order_index")),
    [{ table: "schedule_items", filter: `trip_id=eq.${tripId}` }],
    []
  );
}
