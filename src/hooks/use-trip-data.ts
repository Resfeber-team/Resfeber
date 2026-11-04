"use client";

import { useLiveQuery, unwrap } from "@/hooks/use-live-query";
import { createClient } from "@/lib/supabase/client";
import type { Expense, Flight, ScheduleItem, Settlement } from "@/types/db";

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

export function useExpenses(tripId: string) {
  const supabase = createClient();
  return useLiveQuery<Expense[]>(
    `expenses:${tripId}`,
    () => unwrap(supabase.from("expenses").select("*, expense_splits(*)").eq("trip_id", tripId).order("created_at", { ascending: false })),
    [{ table: "expenses", filter: `trip_id=eq.${tripId}` }, { table: "expense_splits" }],
    []
  );
}

export function useSettlements(tripId: string) {
  const supabase = createClient();
  return useLiveQuery<Settlement[]>(
    `settlements:${tripId}`,
    () => unwrap(supabase.from("settlements").select("*").eq("trip_id", tripId).order("created_at", { ascending: false })),
    [{ table: "settlements", filter: `trip_id=eq.${tripId}` }],
    []
  );
}
