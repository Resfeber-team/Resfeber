import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { takeLlmBudget } from "@/lib/server/llm";

/**
 * 발음 듣기용 TTS. LLM 게이트웨이(COPA)의 /api/v1/audio/tts 를 서버에서 호출해 mp3를 돌려준다.
 * - TTS_MODEL: 기본 gpt-4o-mini-tts (tts-1, tts-1-hd, gemini-2.5-flash-tts 등)
 * - TTS_VOICE: 기본 OpenAI 계열 nova, Gemini 계열 Kore
 * 같은 문장은 인스턴스 메모리에 캐시해 토큰을 아낀다.
 */
const cache = new Map<string, Uint8Array>();
let cacheBytes = 0;
const MAX_CACHE_BYTES = 24 * 1024 * 1024;

function remember(key: string, audio: Uint8Array) {
  cache.set(key, audio);
  cacheBytes += audio.byteLength;
  while (cacheBytes > MAX_CACHE_BYTES && cache.size > 1) {
    const [oldKey, old] = cache.entries().next().value as [string, Uint8Array];
    cache.delete(oldKey);
    cacheBytes -= old.byteLength;
  }
}

const audioResponse = (audio: Uint8Array) =>
  new NextResponse(Buffer.from(audio), {
    headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=86400", "Content-Length": String(audio.byteLength) },
  });

/** 게이트웨이 응답에서 오디오 바이트를 꺼낸다 (b64_json · url · 바로 오디오 모두 대응) */
async function extractAudio(res: Response): Promise<Uint8Array | null> {
  const type = res.headers.get("content-type") ?? "";
  if (type.startsWith("audio/") || type === "application/octet-stream") return new Uint8Array(await res.arrayBuffer());
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  const result = (body?.result ?? body?.data ?? body) as Record<string, unknown> | unknown[] | null;
  const item = (Array.isArray(result) ? result[0] : result) as Record<string, unknown> | null;
  const b64 = item?.b64_json ?? item?.audio ?? body?.b64_json;
  if (typeof b64 === "string" && b64.length > 0) return new Uint8Array(Buffer.from(b64, "base64"));
  const url = item?.url ?? body?.url;
  if (typeof url === "string" && url.startsWith("https://")) {
    const audio = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (audio.ok) return new Uint8Array(await audio.arrayBuffer());
  }
  return null;
}

export async function POST(request: Request) {
  const base = process.env.LLM_BASE_URL;
  const key = process.env.LLM_API_KEY;
  if (!base || !key) return NextResponse.json({ error: "음성 서비스가 설정되지 않았어요." }, { status: 503 });

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { text?: unknown; lang?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim().replace(/\s+/g, " ") : "";
  const lang = typeof body?.lang === "string" && /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(body.lang) ? body.lang : "";
  if (!text || text.length > 300) return NextResponse.json({ error: "읽을 문장을 확인해 주세요." }, { status: 400 });

  const model = process.env.TTS_MODEL || "gpt-4o-mini-tts";
  const voice = process.env.TTS_VOICE || (model.startsWith("gemini") ? "Kore" : "nova");
  const cacheKey = `${model}:${voice}:${lang}:${text}`;
  const hit = cache.get(cacheKey);
  if (hit) return audioResponse(hit);

  if (!takeLlmBudget(user.id, 1)) return NextResponse.json({ error: "요청이 많아요. 잠시 후 다시 시도해 주세요." }, { status: 429 });

  try {
    const res = await fetch(new URL("/api/v1/audio/tts", base).toString(), {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Codyssey-Session-Id": "resfeber-tts" },
      body: JSON.stringify({ model, input: text, voice, format: "mp3", response_format: "b64_json" }),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    if (!res.ok) {
      console.warn("TTS unavailable", { status: res.status });
      return NextResponse.json({ error: "음성을 만들지 못했어요." }, { status: 502 });
    }
    const audio = await extractAudio(res);
    if (!audio?.byteLength) return NextResponse.json({ error: "음성을 만들지 못했어요." }, { status: 502 });
    remember(cacheKey, audio);
    return audioResponse(audio);
  } catch {
    return NextResponse.json({ error: "음성 서비스에 연결하지 못했어요." }, { status: 504 });
  }
}
