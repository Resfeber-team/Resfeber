import { NextResponse } from "next/server";
import { generateJson, isLlmConfigured, takeLlmBudget } from "@/lib/server/llm";
import { createClient } from "@/lib/supabase/server";
import { CURRENCIES } from "@/lib/constants";
import type { ExpenseCategory } from "@/types/db";

export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024;
const MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type MediaType = (typeof MEDIA_TYPES)[number];
const CATEGORIES: ExpenseCategory[] = ["food", "transport", "ticket", "shopping", "other"];

type Raw = {
  readable: boolean;
  merchant: string;
  total: number;
  currency: string;
  date: string;
  category: string;
  items: { name: string; name_ko: string; price: number; qty: number }[];
};

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["readable", "merchant", "total", "currency", "date", "category", "items"],
  properties: {
    readable: {
      type: "boolean",
      description: "사진이 영수증이고 총액을 읽을 수 있으면 true",
    },
    merchant: {
      type: "string",
      description: "가게 이름 (영수증 표기 그대로, 모르면 빈 문자열)",
    },
    total: {
      type: "number",
      description: "최종 결제 총액 (세금·봉사료 포함, 할인 반영). 모르면 0",
    },
    currency: {
      type: "string",
      description: "ISO 4217 통화 코드 (예: JPY, KRW, USD). 모르면 빈 문자열",
    },
    date: {
      type: "string",
      description: "결제 날짜 YYYY-MM-DD. 모르면 빈 문자열",
    },
    category: {
      type: "string",
      enum: CATEGORIES,
      description: "food=식당·카페·편의점 음식, transport=교통, ticket=입장권·체험, shopping=쇼핑, other=그 외",
    },
    items: {
      type: "array",
      description: "구매 항목 (세금·소계·합계·거스름돈 줄은 제외)",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "name_ko", "price", "qty"],
        properties: {
          name: { type: "string", description: "영수증에 적힌 항목명" },
          name_ko: {
            type: "string",
            description: "짧은 한국어 이름 (이미 한국어면 그대로)",
          },
          price: {
            type: "number",
            description: "이 줄의 합계 금액 (수량 반영)",
          },
          qty: { type: "number", description: "수량 (모르면 1)" },
        },
      },
    },
  },
} as const;

const SYSTEM = `당신은 여행 영수증을 읽어 가계부 항목으로 정리하는 도우미입니다.
- 사진에 보이는 숫자만 사용하고 추측으로 금액을 만들지 마세요.
- total 은 실제로 결제한 최종 금액입니다. 거스름돈·받은 돈(お預り, 現金)과 혼동하지 마세요.
- 일본 영수증의 合計/お会計, 한국 영수증의 합계/결제금액, 영어 영수증의 Total 을 우선합니다.
- 금액은 통화의 기본 단위로 적습니다 (예: ¥1,280 → 1280, $12.50 → 12.5).
- 영수증이 아니거나 너무 흐려 총액을 읽을 수 없으면 readable 을 false 로 하세요.`;

const num = (v: unknown, max = 1e12) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n > 0 && n < max ? Math.round(n * 100) / 100 : 0;
};

export async function POST(request: Request) {
  if (!isLlmConfigured()) return NextResponse.json({ error: "영수증 인식을 사용할 수 없어요." }, { status: 503 });

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "사진을 받지 못했어요." }, { status: 400 });
  }
  const file = form.get("image");
  const hint = String(form.get("currency") ?? "").toUpperCase();
  const tripId = form.get("tripId");
  if (typeof tripId !== "string" || !/^[0-9a-f-]{36}$/i.test(tripId)) return NextResponse.json({ error: "여행을 선택해 주세요." }, { status: 400 });
  const { data: member } = await supabase.from("trip_members").select("user_id").eq("trip_id", tripId).eq("user_id", user.id).maybeSingle();
  if (!member) return NextResponse.json({ error: "여행 멤버만 사용할 수 있어요." }, { status: 403 });
  if (!(file instanceof Blob) || file.size === 0) return NextResponse.json({ error: "사진을 받지 못했어요." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "사진이 너무 커요. 다시 찍어 주세요." }, { status: 413 });
  const mediaType = (MEDIA_TYPES as readonly string[]).includes(file.type) ? (file.type as MediaType) : null;
  if (!mediaType) return NextResponse.json({ error: "JPG·PNG 사진만 읽을 수 있어요." }, { status: 415 });

  if (!takeLlmBudget(user.id, 2)) return NextResponse.json({ error: "잠시 후 다시 시도해 주세요." }, { status: 429 });

  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  try {
    const raw = await generateJson<Raw>({
      schema,
      signal: request.signal,
      system: SYSTEM,
      fast: true,
      maxTokens: 3000,
      content: [
        {
          type: "image",
          source: { type: "base64", media_type: mediaType, data },
        },
        {
          type: "text",
          text: `여행 통화는 ${hint || "알 수 없음"}입니다. 영수증 통화가 명확하지 않으면 이 통화로 보세요. 영수증 내용을 정리해 주세요.`,
        },
      ],
    });

    const total = num(raw.total);
    if (!raw.readable || total <= 0)
      return NextResponse.json(
        {
          error: "영수증에서 금액을 찾지 못했어요. 밝은 곳에서 영수증 전체가 보이게 다시 찍어 주세요.",
        },
        { status: 422 },
      );

    const code = String(raw.currency ?? "").toUpperCase();
    const currency = CURRENCIES.some((c) => c.code === code) ? code : CURRENCIES.some((c) => c.code === hint) ? hint : "KRW";
    const items = (Array.isArray(raw.items) ? raw.items : [])
      .slice(0, 40)
      .map((it) => ({
        name: String(it.name ?? "")
          .trim()
          .slice(0, 60),
        name_ko:
          String(it.name_ko ?? "")
            .trim()
            .slice(0, 40) || null,
        price: num(it.price),
        qty: Math.max(1, Math.round(Number(it.qty) || 1)),
      }))
      .filter((it) => it.name && it.price > 0);

    return NextResponse.json({
      merchant:
        String(raw.merchant ?? "")
          .trim()
          .slice(0, 60) || null,
      total,
      currency,
      date: /^\d{4}-\d{2}-\d{2}$/.test(raw.date ?? "") ? raw.date : null,
      category: CATEGORIES.includes(raw.category as ExpenseCategory) ? raw.category : "other",
      items,
    });
  } catch {
    return NextResponse.json({ error: "영수증을 읽지 못했어요. 다시 시도해 주세요." }, { status: 502 });
  }
}
