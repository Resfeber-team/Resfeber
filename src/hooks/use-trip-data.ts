"use client";

import { useLiveQuery, unwrap } from "@/hooks/use-live-query";
import { createClient } from "@/lib/supabase/client";
import type { Checklist, Expense, Flight, Poll, ScheduleItem, Settlement, TransportSummary } from "@/types/db";

/** 여행방 데이터 조회 함수 (훅과 오프라인 저장에서 공용) */
export const tripQueries = {
  flights: (tripId: string) => ({
    key: `flights:${tripId}`,
    fetch: () => unwrap<Flight[]>(createClient().from("flights").select("*").eq("trip_id", tripId).order("departure_time")),
    subs: [{ table: "flights", filter: `trip_id=eq.${tripId}` }],
  }),
  schedule: (tripId: string) => ({
    key: `schedule:${tripId}`,
    fetch: () => unwrap<ScheduleItem[]>(createClient().from("schedule_items").select("*").eq("trip_id", tripId).order("date").order("order_index")),
    subs: [{ table: "schedule_items", filter: `trip_id=eq.${tripId}` }],
  }),
  expenses: (tripId: string) => ({
    key: `expenses:${tripId}`,
    fetch: () =>
      unwrap<Expense[]>(createClient().from("expenses").select("*, expense_splits(*)").eq("trip_id", tripId).order("created_at", { ascending: false })),
    subs: [{ table: "expenses", filter: `trip_id=eq.${tripId}` }, { table: "expense_splits" }],
  }),
  settlements: (tripId: string) => ({
    key: `settlements:${tripId}`,
    fetch: () => unwrap<Settlement[]>(createClient().from("settlements").select("*").eq("trip_id", tripId).order("created_at", { ascending: false })),
    subs: [{ table: "settlements", filter: `trip_id=eq.${tripId}` }],
  }),
  polls: (tripId: string) => ({
    key: `polls:${tripId}`,
    fetch: () =>
      unwrap<Poll[]>(
        createClient().from("polls").select("*, poll_options(*, poll_votes(user_id))").eq("trip_id", tripId).order("created_at", { ascending: false })
      ),
    subs: [{ table: "polls", filter: `trip_id=eq.${tripId}` }, { table: "poll_options" }, { table: "poll_votes" }],
  }),
  checklists: (tripId: string) => ({
    key: `checklists:${tripId}`,
    fetch: () =>
      unwrap<Checklist[]>(
        createClient()
          .from("checklists")
          .select("*, checklist_items(*)")
          .eq("trip_id", tripId)
          .order("created_at")
          .order("order_index", { referencedTable: "checklist_items" })
      ),
    subs: [{ table: "checklists", filter: `trip_id=eq.${tripId}` }, { table: "checklist_items" }],
  }),
  transport: (tripId: string) => ({
    key: `transport:${tripId}`,
    fetch: () => unwrap<TransportSummary[]>(createClient().from("transport_summaries").select("*").eq("trip_id", tripId).order("date")),
    subs: [{ table: "transport_summaries", filter: `trip_id=eq.${tripId}` }],
  }),
};

function useTripQuery<T>(q: { key: string; fetch: () => Promise<T>; subs: { table: string; filter?: string }[] }, initial: T) {
  return useLiveQuery<T>(q.key, q.fetch, q.subs, initial);
}

export const useFlights = (tripId: string) => useTripQuery<Flight[]>(tripQueries.flights(tripId), []);
export const useScheduleItems = (tripId: string) => useTripQuery<ScheduleItem[]>(tripQueries.schedule(tripId), []);
export const useExpenses = (tripId: string) => useTripQuery<Expense[]>(tripQueries.expenses(tripId), []);
export const useSettlements = (tripId: string) => useTripQuery<Settlement[]>(tripQueries.settlements(tripId), []);
export const usePolls = (tripId: string) => useTripQuery<Poll[]>(tripQueries.polls(tripId), []);
export const useChecklists = (tripId: string) => useTripQuery<Checklist[]>(tripQueries.checklists(tripId), []);
export const useTransportSummaries = (tripId: string) => useTripQuery<TransportSummary[]>(tripQueries.transport(tripId), []);
