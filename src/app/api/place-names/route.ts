import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ID_RE = /^[A-Za-z0-9_-]{10,300}$/;
const MAX_IDS = 60;

/** 장소 이름을 요청한 언어로 (Google 장소 정보). 한 장소는 30일 동안 서버에 캐시 */
async function localizedName(placeId: string, language: "en" | "ja", key: string) {
  try {
    const res = await fetch(`https://places.googleapis.com/v1/places/${placeId}?languageCode=${language}`, {
      headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "displayName" },
      next: { revalidate: 60 * 60 * 24 * 30 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const p = (await res.json()) as { displayName?: { text?: string } };
    const name = p.displayName?.text?.trim();
    return name && name.length <= 200 ? name : null;
  } catch {
    return null;
  }
}

/** POST { ids: string[], language: "en" | "ja" } → { names: { [placeId]: string } } */
export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const key = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!key) return NextResponse.json({ names: {} });

  const body = (await request.json().catch(() => null)) as { ids?: unknown; language?: unknown } | null;
  const language = body?.language === "en" || body?.language === "ja" ? body.language : null;
  const ids = Array.isArray(body?.ids) ? Array.from(new Set(body.ids.filter((v): v is string => typeof v === "string" && ID_RE.test(v)))).slice(0, MAX_IDS) : [];
  if (!language || !ids.length) return NextResponse.json({ error: "요청을 확인해 주세요." }, { status: 400 });

  const names: Record<string, string> = {};
  // 동시에 너무 많이 부르지 않도록 8개씩
  for (let i = 0; i < ids.length; i += 8) {
    const chunk = ids.slice(i, i + 8);
    const results = await Promise.all(chunk.map((id) => localizedName(id, language, key)));
    chunk.forEach((id, j) => {
      const name = results[j];
      if (name) names[id] = name;
    });
  }
  return NextResponse.json({ names }, { headers: { "Cache-Control": "private, no-store" } });
}
