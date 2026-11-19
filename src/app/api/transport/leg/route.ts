import {takeBudget, TransitousError} from "@/lib/server/directions";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { computeLeg } from "@/lib/server/routes";

type Point = { name: string; lat: number; lng: number };

export async function POST(request: Request) {
  const key = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!key) return NextResponse.json({ error: "GOOGLE_MAPS_SERVER_KEY가 설정되지 않았어요." }, { status: 503 });

  const supabase = createClient();
  // 외부 유료 API를 호출하므로 철회된 세션까지 걸러내는 getUser로 확인
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });

  const { from, to, currency } = (await request.json().catch(()=>({}))) as { from: Point; to: Point; currency: string };
  const valid = (p: Point) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat)<=90 && Math.abs(p.lng)<=180 && typeof p.name==="string" && p.name.length<=300;
  if (!valid(from) || !valid(to)) return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });

  if(typeof currency!=="string"||!/^[A-Z]{3}$/.test(currency))return NextResponse.json({error:"잘못된 요청이에요."},{status:400});
  if(!takeBudget(user.id,3))return NextResponse.json({error:"잠시 후 다시 시도해 주세요."},{status:429});
  try {
    const leg = await computeLeg(from, to, new Date(Date.now() + 5 * 60000), currency || "JPY", key,"transit");
    return NextResponse.json({ leg });
  } catch (error) {
    if (error instanceof TransitousError) return NextResponse.json({ error: "경로 서비스에 일시적인 문제가 있어요." }, { status: 502 });
    throw error;
  }
}
