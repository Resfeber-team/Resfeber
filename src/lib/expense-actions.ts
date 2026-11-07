"use client";

import { createClient } from "@/lib/supabase/client";
import type { Expense, Settlement } from "@/types/db";

/** 지출과 분담은 하나의 트랜잭션으로 저장한다. */
async function saveExpense(e: Expense) {
  const { expense_splits, ...payload } = e;
  const { error } = await createClient().rpc("save_expense_v2", {
    payload,
    splits: expense_splits ?? [],
  });
  return error;
}
export const insertExpense = saveExpense;
export const updateExpense = saveExpense;

export async function deleteExpense(id: string) {
  const { error } = await createClient().from("expenses").delete().eq("id", id);
  return error;
}

export async function insertSettlement(s: Pick<Settlement, "id" | "trip_id" | "from_user" | "to_user" | "amount_krw" | "created_at">) {
  const { error } = await createClient().from("settlements").upsert(s, { onConflict: "id", ignoreDuplicates: true });
  return error;
}

export async function deleteSettlement(id: string) {
  const { error } = await createClient().from("settlements").delete().eq("id", id);
  return error;
}

export function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ ((Math.random() * 16) >> (Number(c) / 4))).toString(16));
}
