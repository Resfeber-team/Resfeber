"use client";
import { createClient } from "@/lib/supabase/client";
import { invalidate } from "@/hooks/use-live-query";
import type { AssistantAction } from "@/lib/assistant-types";

export async function applyAssistantAction(tripId: string, action: AssistantAction) {
  const { error } = await createClient().rpc("apply_trip_suggestion", {
    tid: tripId,
    action,
  });
  if (error) throw new Error("적용하지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.");
  for (const key of ["markers", "schedule", "checklists"]) invalidate(`${key}:${tripId}`);
}
