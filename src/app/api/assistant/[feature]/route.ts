import { NextResponse } from "next/server";
import { guardTrip, llmErrorResponse } from "@/lib/server/ai/guard";
import { loadTripData, loadForecast } from "@/lib/server/ai/context";
import { generateDayPlan, generatePacking, generatePhrases, generateDiary, diaryFacts } from "@/lib/server/ai/features";
import { tripDays } from "@/lib/date";

export const maxDuration = 60;

export async function POST(request: Request, { params }: { params: { feature: string } }) {
  if (!["plan", "packing", "phrases", "diary"].includes(params.feature)) return NextResponse.json({ error: "없는 기능이에요." }, { status: 404 });
  const body = await request.json().catch(() => null);
  const guard = await guardTrip(body?.tripId, 2);
  if (!guard.ok) return guard.response;
  try {
    const feature = params.feature;
    const data = await loadTripData(guard.supabase, body.tripId,
      feature === "phrases" ? [] : feature === "packing" ? ["flights", "checklists"] : feature === "plan" ? ["markers", "schedule", "flights"] : ["markers", "schedule", "photos", "expenses"]);
    if (!data) return NextResponse.json({ error: "여행을 찾을 수 없어요." }, { status: 404 });
    if ((feature === "plan" || feature === "diary") && !tripDays(data.trip.start_date, data.trip.end_date).includes(body.date))
      return NextResponse.json({ error: "여행 기간 안의 날짜를 골라 주세요." }, { status: 400 });
    if (feature === "phrases") {
      if (typeof body.query !== "string" || !body.query.trim() || body.query.length > 200)
        return NextResponse.json({ error: "상황을 200자 이내로 입력해 주세요." }, { status: 400 });
      return NextResponse.json({
        result: await generatePhrases(data.trip.destination, body.query, request.signal),
      });
    }
    if (feature === "diary") {
      const facts = diaryFacts(data, body.date);
      if (!facts) return NextResponse.json({ error: "이 날의 일정이나 사진을 먼저 기록해 주세요." }, { status: 422 });
      return NextResponse.json({
        result: await generateDiary(facts, body.date < new Date().toISOString().slice(0, 10), request.signal),
      });
    }
    const forecast = await loadForecast(data.trip);
    if (feature === "plan") {
      const result = await generateDayPlan(data, body.date, forecast, typeof body.wish === "string" ? body.wish.slice(0, 300) : null, request.signal);
      if (!result) return NextResponse.json({ error: "지도에 방문할 장소를 먼저 저장해 주세요." }, { status: 422 });
      return NextResponse.json({ result });
    }
    const { count } = await guard.supabase.from("trip_members").select("user_id", { count: "exact", head: true }).eq("trip_id", body.tripId);
    return NextResponse.json({
      result: await generatePacking(data, forecast, count ?? 1, request.signal),
    });
  } catch (error) {
    return llmErrorResponse(error);
  }
}
