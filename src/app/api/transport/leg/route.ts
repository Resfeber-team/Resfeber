import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { computeLeg } from "@/lib/server/routes";

type Point = { name: string; lat: number; lng: number };

export async function POST(request: Request) {
  const key = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!key) return NextResponse.json({ error: "GOOGLE_MAPS_SERVER_KEY가 설정되지 않았어요." }, { status: 503 });

  const supabase = createClient();
  const { data: claimData } = await supabase.auth.getClaims();
  const user = claimData?.claims?.sub ? { id: claimData.claims.sub } : null;
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });

  const { from, to, currency } = (await request.json()) as { from: Point; to: Point; currency: string };
  const valid = (p: Point) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng);
  if (!valid(from) || !valid(to)) return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });

  const leg = await computeLeg(from, to, new Date(Date.now() + 5 * 60000), currency || "JPY", key);
  return NextResponse.json({ leg });
}
