import { NextResponse } from "next/server";
import { isLlmConfigured } from "@/lib/server/llm";
import { guardTrip, describeLlmError } from "@/lib/server/ai/guard";
import { loadTripData, loadForecast, tripContext } from "@/lib/server/ai/context";
import { runChat, sanitizeHistory } from "@/lib/server/ai/chat";
import type { ChatEvent } from "@/lib/assistant-types";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ available: isLlmConfigured() });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const guard = await guardTrip(body?.tripId, 3);
  if (!guard.ok) return guard.response;
  const messages = sanitizeHistory(body?.messages);
  if (!messages.length) return NextResponse.json({ error: "질문을 입력해 주세요." }, { status: 400 });
  let data: Awaited<ReturnType<typeof loadTripData>>;
  try { data = await loadTripData(guard.supabase, body.tripId, ["markers", "schedule", "flights", "expenses", "checklists"]); }
  catch { return NextResponse.json({ error: "여행 정보를 불러오지 못했어요. 다시 시도해 주세요." }, { status: 502 }); }
  if (!data) return NextResponse.json({ error: "여행을 찾을 수 없어요." }, { status: 404 });
  const forecast = await loadForecast(data.trip);
  const encoder = new TextEncoder();
  const abort = new AbortController();
  const onAbort = () => abort.abort();
  request.signal.addEventListener("abort", onAbort, { once: true });
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (event: ChatEvent) => {
        if (!abort.signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      try {
        await runChat({
          data,
          forecast,
          context: tripContext(data, forecast, new Date().toISOString().slice(0, 10)),
          messages,
          emit,
          signal: abort.signal,
        });
      } catch (error) {
        if (!abort.signal.aborted) emit({ t: "error", v: describeLlmError(error).message });
      } finally {
        request.signal.removeEventListener("abort", onAbort);
        if (!abort.signal.aborted) {
          emit({ t: "done" });
          controller.close();
        }
      }
    },
    cancel() {
      abort.abort();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
