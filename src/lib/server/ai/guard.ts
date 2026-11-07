import "server-only";
import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { isLlmConfigured, takeLlmBudget } from "@/lib/server/llm";

type Guarded = { ok: true; supabase: ReturnType<typeof createClient>; userId: string } | { ok: false; response: NextResponse };

const fail = (status: number, error: string): Guarded => ({
  ok: false,
  response: NextResponse.json({ error }, { status }),
});

/** 여행 비서 API 공통 검사: 설정 → 로그인 → 여행 멤버 → 호출 예산 */
export async function guardTrip(tripId: unknown, cost = 1): Promise<Guarded> {
  if (!isLlmConfigured()) return fail(503, "여행 비서를 지금은 쓸 수 없어요.");
  if (typeof tripId !== "string" || !/^[0-9a-f-]{36}$/i.test(tripId)) return fail(400, "잘못된 요청이에요.");

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(401, "로그인이 필요해요.");

  // RLS로 멤버만 조회되므로 행이 없으면 접근 권한이 없는 것
  const { data: member } = await supabase.from("trip_members").select("user_id").eq("trip_id", tripId).eq("user_id", user.id).maybeSingle();
  if (!member) return fail(403, "이 여행에 참여한 멤버만 쓸 수 있어요.");

  if (!takeLlmBudget(user.id, cost)) return fail(429, "요청이 많아요. 잠시 후 다시 시도해 주세요.");
  return { ok: true, supabase, userId: user.id };
}

/** LLM 호출 오류를 사용자에게 보여줄 문장과 상태 코드로 바꾼다 */
export function describeLlmError(e: unknown): {
  status: number;
  message: string;
} {
  if (e instanceof Anthropic.APIUserAbortError) return { status: 499, message: "요청을 취소했어요." };
  if (e instanceof Anthropic.RateLimitError)
    return {
      status: 429,
      message: "요청이 많아요. 잠시 후 다시 시도해 주세요.",
    };
  if (e instanceof Anthropic.APIConnectionTimeoutError)
    return {
      status: 504,
      message: "응답이 너무 오래 걸려요. 다시 시도해 주세요.",
    };
  if (e instanceof Anthropic.APIConnectionError) return { status: 502, message: "연결이 불안정해요. 다시 시도해 주세요." };
  if (e instanceof Anthropic.APIError && e.status === 529)
    return {
      status: 503,
      message: "지금 요청이 몰려 있어요. 잠시 후 다시 시도해 주세요.",
    };
  if (e instanceof Anthropic.APIError)
    return {
      status: 502,
      message: "답변을 만들지 못했어요. 다시 시도해 주세요.",
    };
  // 직접 만든 한국어 오류 문장만 그대로 보여준다
  if (e instanceof Error && /[가-힣]/.test(e.message)) return { status: 500, message: e.message };
  return {
    status: 500,
    message: "답변을 만들지 못했어요. 다시 시도해 주세요.",
  };
}

export function llmErrorResponse(e: unknown) {
  const { status, message } = describeLlmError(e);
  return NextResponse.json({ error: message }, { status });
}
