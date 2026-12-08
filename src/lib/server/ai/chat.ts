import "server-only";
import { responseLanguage } from "@/lib/i18n/server";
import type Anthropic from "@anthropic-ai/sdk";
import { llm, models } from "@/lib/server/llm";
import { markerRefs, type TripData } from "@/lib/server/ai/context";
import { placePhotoUrl, searchPlaces, type FoundPlace } from "@/lib/server/ai/places";
import type { DailyWeather } from "@/app/api/weather/route";
import { tripDays } from "@/lib/date";
import type { AssistantAction, ChatEvent, ChatTurn, InfoCard, PlaceCard, ProposedPlace, ShortcutTarget } from "@/lib/assistant-types";

const MAX_ROUNDS = 4;

const TOOLS: Anthropic.Tool[] = [
  {
    name: "search_places",
    description:
      "여행지 근처의 실제 장소를 Google 지도에서 검색해요. 식당·카페·관광지·실내 명소를 추천하기 전에 반드시 먼저 호출해서 실제로 있는 곳만 추천하세요. 결과의 평점·영업 여부는 검색 시점 기준이에요.",
    input_schema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "검색어. 예: '아사쿠사 근처 라멘', '시부야 실내 데이트'",
        },
        near_ref: {
          type: "string",
          description: "이 저장 장소(P 코드) 근처를 우선 검색. 없으면 여행지 중심",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "show_place_cards",
    description:
      "search_places 결과 중 추천할 장소를 카드로 보여줘요. 카드에 이름·주소·평점이 나오고 사용자가 바로 저장하거나 일정에 넣을 수 있어요. 장소를 추천할 땐 반드시 이 도구로 보여주세요.",
    input_schema: {
      type: "object",
      properties: {
        places: {
          type: "array",
          maxItems: 4,
          items: {
            type: "object",
            properties: {
              ref: { type: "string", description: "search_places 결과의 ref (예: S2)" },
              reason: { type: "string", description: "추천 이유 한 문장 (응답 언어로)" },
            },
            required: ["ref"],
          },
        },
      },
      required: ["places"],
    },
  },
  {
    name: "show_card",
    description:
      "답변에 정보 카드를 붙여요. 글보다 카드가 보기 좋을 때 적극적으로 쓰세요 (사용자가 요청하지 않아도 여행에 도움이 되면 1~2개 덧붙여요). " +
      "weather: 날짜의 예보 카드(dates). day_plan: 그날 일정 타임라인(date). budget: 경비·예산 요약. " +
      "phrases: 현지어 표현(language, lang, phrases). notice: 주의사항·준비물·에티켓 같은 요점(tone, title, items). " +
      "steps: 순서가 있는 방법 안내 — 교통카드 사는 법, 공항에서 시내 가는 법 등(title, steps). shortcut: 앱 기능 바로가기(target, note).",
    input_schema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["weather", "day_plan", "budget", "phrases", "notice", "steps", "shortcut"] },
        dates: { type: "array", items: { type: "string" }, maxItems: 5, description: "weather: YYYY-MM-DD 목록" },
        date: { type: "string", description: "day_plan: YYYY-MM-DD" },
        language: { type: "string", description: "phrases: 언어 이름 (예: 일본어)" },
        lang: { type: "string", description: "phrases: BCP 47 코드 (예: ja-JP)" },
        phrases: {
          type: "array",
          maxItems: 6,
          items: {
            type: "object",
            properties: { local: { type: "string" }, pronunciation: { type: "string", description: "응답 언어 사용자가 읽을 수 있는 발음" }, meaning: { type: "string" } },
            required: ["local", "meaning"],
          },
        },
        tone: { type: "string", enum: ["info", "warning", "tip"] },
        title: { type: "string" },
        items: { type: "array", items: { type: "string" }, maxItems: 6 },
        steps: {
          type: "array",
          maxItems: 6,
          items: { type: "object", properties: { title: { type: "string" }, detail: { type: "string" } }, required: ["title"] },
        },
        target: { type: "string", enum: ["exchange", "transit", "checklist", "flights", "phrases", "tips", "report", "expenses", "schedule", "polls"] },
        note: { type: "string", description: "shortcut: 왜 이 기능이 도움이 되는지 한 문장" },
      },
      required: ["kind"],
    },
  },
  {
    name: "propose_place",
    description: "저장 장소(지도)에 새 장소를 추가하자고 제안 카드를 만들어요. 사용자가 카드에서 '적용'을 눌러야 저장돼요.",
    input_schema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "지도에서 찾을 장소 이름 (가능하면 지역명 포함)",
        },
        date: {
          type: "string",
          description: "가기로 할 날짜 YYYY-MM-DD (정해지지 않았으면 생략)",
        },
        reason: { type: "string", description: "추천 이유 한 문장" },
      },
      required: ["query"],
    },
  },
  {
    name: "propose_schedule",
    description:
      "일정에 항목을 추가하자고 제안 카드를 만들어요. 저장된 장소면 place_ref(P 코드)를, 새 장소면 place_query를 쓰세요. 식사는 slot을 breakfast/lunch/dinner로 하면 그날 비어 있는 식사 칸을 채워요.",
    input_schema: {
      type: "object",
      properties: {
        date: { type: "string", description: "YYYY-MM-DD (여행 기간 안)" },
        time: { type: "string", description: "HH:MM 24시간제 (모르면 생략)" },
        slot: {
          type: "string",
          enum: ["spot", "breakfast", "lunch", "dinner"],
        },
        place_ref: { type: "string", description: "저장된 장소의 P 코드" },
        place_query: {
          type: "string",
          description: "저장되지 않은 장소라면 지도 검색어",
        },
        title: {
          type: "string",
          description: "장소가 없는 일정의 제목 (예: 숙소에서 휴식)",
        },
        reason: { type: "string", description: "제안 이유 한 문장" },
      },
      required: ["date", "slot"],
    },
  },
  {
    name: "propose_checklist",
    description: "체크리스트에 항목을 추가하자고 제안 카드를 만들어요. 같은 제목의 공용 목록이 있으면 거기에 더해져요.",
    input_schema: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "목록 제목 (예: 준비물, 쇼핑 리스트)",
        },
        items: {
          type: "array",
          items: { type: "string" },
          description: "짧은 항목들 (최대 15개)",
        },
      },
      required: ["title", "items"],
    },
  },
];

function systemPrompt(context: string) {
  return `너는 친구들이 함께 쓰는 여행 앱의 '여행 비서'야. 아래 지정된 응답 언어로 짧고 실용적으로 답해.

규칙:
- 아래 여행 정보와 도구 결과에 있는 내용만 사실처럼 말해. 예약 여부, 가격, 영업시간, 평점은 도구 결과에 있을 때만 말하고 없으면 확인이 필요하다고 말해.
- 모호한 요청에도 여행지·저장한 숙소·일정으로 합리적인 기준점을 정해 먼저 3곳을 제안해. 사용자가 이미 지역이나 음식 종류를 말했으면 다시 묻지 마. 장소 추천은 지도 검색어에 지역명과 음식 종류를 명확히 넣어. 도구 호출 전에는 짧은 상태만 말하고, 도구 결과를 받은 뒤 구체적인 이름·주소·평점이 있는 경우 평점·추천 이유를 안내해.
- 날씨·하루 일정·경비 질문에는 show_card(weather/day_plan/budget)로 카드를 붙이고 본문은 핵심만 한두 줄로 말해. 현지 표현, 주의사항, 준비물, 이동 방법처럼 정리가 필요한 내용은 phrases/notice/steps 카드로 보여줘. 앱에 관련 기능(환율, 실시간 교통, 체크리스트, 항공권 등)이 있으면 shortcut 카드를 붙여. 한 답변에 카드는 4개 이하로.
- 장소를 추천할 때는 먼저 search_places로 실제 장소를 찾고, 고른 곳을 show_place_cards로 카드로 보여줘. 카드에 이름·주소·평점과 저장·일정 추가 버튼이 나오니 본문에선 주소·평점을 반복하지 말고 한두 줄로 고른 기준만 말해. 저장된 장소를 말할 땐 이름을 쓰고 P 코드·S 코드는 사용자에게 보여주지 마.
- 일정·장소·체크리스트를 바꾸자는 요청이면 propose_place / propose_schedule / propose_checklist 도구로 제안 카드를 만들어. 너는 직접 저장할 수 없으니 "추가했어요"라고 하지 말고 "카드에서 적용을 눌러 주세요"라고 안내해. 제안은 한 번에 3개 이하로.
- 동선 질문에는 장소 좌표를 보고 가까운 순서로 묶어서 설명해. 하루 일정을 통째로 다시 짜는 건 일정 탭의 '자동으로 일정 짜기'에서 미리보고 적용할 수 있다고 알려 줘.
- 날씨 질문은 예보에 있는 날짜만 답하고, 예보가 없는 날짜는 아직 예보가 없다고 말해.
- 예산 질문엔 공동 예산 목표·납입 기록과 경비를 구분해서 답해. 목표가 미등록이면 미등록이라고 말하고 서로 다른 통화의 금액을 그대로 더하지 마.
- 마크다운 제목, 표, 굵은 글씨, 이모지는 쓰지 마. 목록이 필요하면 "- "로 시작하는 줄만 써. 대체로 10줄 이내로 답해.

${context}\n\n${responseLanguage()}`;
}

/** 클라이언트가 보낸 대화를 API 형식에 맞게 정리한다 (user로 시작·끝, 역할 번갈아) */
export function sanitizeHistory(turns: unknown): Anthropic.MessageParam[] {
  if (!Array.isArray(turns)) return [];
  const out: Anthropic.MessageParam[] = [];
  for (const t of turns.slice(-16) as ChatTurn[]) {
    if (!t || (t.role !== "user" && t.role !== "assistant") || typeof t.text !== "string") continue;
    const text = t.text.trim().slice(0, 4000);
    if (!text) continue;
    const last = out[out.length - 1];
    if (last && last.role === t.role) last.content = `${last.content as string}\n\n${text}`;
    else out.push({ role: t.role, content: text });
  }
  while (out.length && out[0].role !== "user") out.shift();
  if (out.length && out[out.length - 1].role !== "user") return [];
  return out;
}

const toProposed = (p: FoundPlace): ProposedPlace => ({
  placeId: p.placeId,
  name: p.name,
  address: p.address,
  lat: p.lat,
  lng: p.lng,
  category: p.category,
});

const str = (v: unknown, max = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const validTime = (v: unknown) => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null);

export async function runChat(opts: {
  data: TripData;
  forecast: DailyWeather[];
  context: string;
  messages: Anthropic.MessageParam[];
  emit: (e: ChatEvent) => void;
  signal: AbortSignal;
}) {
  const { data, emit, signal } = opts;
  const refs = markerRefs(data.markers);
  const days = new Set(tripDays(data.trip.start_date, data.trip.end_date));
  const center = data.trip.dest_lat != null && data.trip.dest_lng != null ? { lat: data.trip.dest_lat, lng: data.trip.dest_lng } : null;
  const messages = [...opts.messages];
  let wrote = false;
  let proposals = 0;
  // search_places 결과를 S 코드로 기억해 카드로 보여줄 때 쓴다
  const searched = new Map<string, FoundPlace>();
  let lastFound: FoundPlace[] = [];
  let cardsShown = false;
  let infoCards = 0;
  const dayList = tripDays(data.trip.start_date, data.trip.end_date);
  const emitPlaces = async (picks: { place: FoundPlace; reason: string | null }[]) => {
    const photos = await Promise.all(picks.map((c) => placePhotoUrl(c.place.photoName, signal)));
    emit({ t: "card", v: { kind: "places", places: picks.map((c, i) => ({ ...toCard(c.place, c.reason), photoUrl: photos[i], priceLevel: c.place.priceLevel })) } });
  };
  const buildCard = (input: Record<string, unknown>): InfoCard | string => {
    const strList = (v: unknown, n: number, max = 120) => (Array.isArray(v) ? v : []).map((x) => str(x, max)).filter((x): x is string => !!x).slice(0, n);
    switch (input.kind) {
      case "weather": {
        const wanted = strList(input.dates, 5, 10);
        const picked = opts.forecast.filter((w) => (wanted.length ? wanted.includes(w.date) : days.has(w.date))).slice(0, 5);
        if (!picked.length) return "그 날짜의 예보가 아직 없어요. 예보가 없다고 말해 주세요.";
        return { kind: "weather", days: picked.map((w) => ({ date: w.date, dayIndex: dayList.indexOf(w.date), id: w.id, description: w.description, min: w.min, max: w.max, pop: w.pop, rain: w.rain })) };
      }
      case "day_plan": {
        const date = str(input.date, 10);
        if (!date || !days.has(date)) return "여행 기간 안의 날짜가 필요해요.";
        const items = data.schedule
          .filter((i) => i.date === date)
          .sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99") || a.order_index - b.order_index)
          .map((i) => ({ time: i.time ? i.time.slice(0, 5) : null, title: data.markers.find((m) => m.id === i.marker_id)?.name ?? i.title ?? "", type: i.type }));
        return { kind: "day_plan", date, dayIndex: dayList.indexOf(date), items };
      }
      case "budget": {
        const byCurrency = new Map<string, number>();
        const byCategory = new Map<string, number>();
        let krw = 0;
        let known = 0;
        data.expenses.forEach((e) => {
          byCurrency.set(e.currency, (byCurrency.get(e.currency) ?? 0) + Number(e.amount));
          const won = e.currency === "KRW" ? Number(e.amount) : e.amount_krw != null ? Number(e.amount_krw) : null;
          if (won != null) { krw += won; known++; byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + won); }
        });
        return {
          kind: "budget",
          count: data.expenses.length,
          totalKrw: known ? Math.round(krw) : null,
          byCurrency: Array.from(byCurrency, ([currency, amount]) => ({ currency, amount })),
          byCategory: Array.from(byCategory, ([category, v]) => ({ category, krw: Math.round(v) })).sort((a, b) => b.krw - a.krw),
          budget: data.budget ? { amount: Number(data.budget.amount), currency: data.budget.currency } : null,
        };
      }
      case "phrases": {
        const items = (Array.isArray(input.phrases) ? input.phrases : []).slice(0, 6).map((p) => p as Record<string, unknown>)
          .map((p) => ({ local: str(p?.local, 120) ?? "", pronunciation: str(p?.pronunciation, 120) ?? "", meaning: str(p?.meaning, 120) ?? "" }))
          .filter((p) => p.local && p.meaning);
        if (!items.length) return "표현이 필요해요.";
        return { kind: "phrases", language: str(input.language, 30) ?? "", lang: str(input.lang, 20) ?? "", items };
      }
      case "notice": {
        const items = strList(input.items, 6, 160);
        if (!items.length) return "항목이 필요해요.";
        const tone = (["info", "warning", "tip"] as const).find((t) => t === input.tone) ?? "info";
        return { kind: "notice", tone, title: str(input.title, 60) ?? "", items };
      }
      case "steps": {
        const items = (Array.isArray(input.steps) ? input.steps : []).slice(0, 6).map((s) => s as Record<string, unknown>)
          .map((s) => ({ title: str(s?.title, 80) ?? "", detail: str(s?.detail, 200) }))
          .filter((s) => s.title);
        if (!items.length) return "단계가 필요해요.";
        return { kind: "steps", title: str(input.title, 60) ?? "", items };
      }
      case "shortcut": {
        const targets: ShortcutTarget[] = ["exchange", "transit", "checklist", "flights", "phrases", "tips", "report", "expenses", "schedule", "polls"];
        const target = targets.find((t) => t === input.target);
        if (!target) return "알 수 없는 바로가기예요.";
        return { kind: "shortcut", target, note: str(input.note, 120) };
      }
    }
    return "알 수 없는 카드예요.";
  };
  const toCard = (p: FoundPlace, reason: string | null): PlaceCard => ({
    ...toProposed(p),
    rating: p.rating,
    ratingCount: p.ratingCount,
    kind: p.kind,
    openNow: p.openNow,
    markerId: data.markers.find((m) => m.place_id === p.placeId)?.id ?? null,
    reason,
  });

  const runTool = async (block: Anthropic.ToolUseBlock): Promise<Anthropic.ToolResultBlockParam> => {
    const input = (block.input ?? {}) as Record<string, unknown>;
    const result = (content: string, isError = false): Anthropic.ToolResultBlockParam => ({
      type: "tool_result",
      tool_use_id: block.id,
      content,
      is_error: isError,
    });
    const propose = (action: AssistantAction, label: string) => {
      proposals++;
      emit({ t: "action", v: action });
      return result(`제안 카드를 보여줬어요: ${label}. 사용자가 '적용'을 눌러야 반영돼요.`);
    };

    if (block.name === "search_places") {
      const query = str(input.query, 120);
      if (!query) return result("검색어가 필요해요.", true);
      emit({ t: "status", v: "장소를 찾고 있어요" });
      const near = refs.marker(str(input.near_ref, 10)) ?? center;
      const found = await searchPlaces(query, near, 6, signal);
      if (!found.length) return result("검색 결과가 없어요. 다른 검색어를 쓰거나, 찾지 못했다고 솔직히 말해 주세요.");
      lastFound = found;
      return result(
        JSON.stringify(
          found.map((p) => {
            const ref = `S${searched.size + 1}`;
            searched.set(ref, p);
            return {
            ref,
            name: p.name,
            kind: p.kind,
            address: p.address,
            rating: p.rating,
            reviews: p.ratingCount,
            open_now: p.openNow,
            lat: +p.lat.toFixed(4),
            lng: +p.lng.toFixed(4),
          };}),
        ),
      );
    }

    if (block.name === "show_place_cards") {
      const picks = (Array.isArray(input.places) ? input.places : []) as Record<string, unknown>[];
      const seen = new Set<string>();
      const cards = picks
        .map((pick) => ({ place: searched.get(str(pick?.ref, 10) ?? ""), reason: str(pick?.reason) }))
        .filter((c): c is { place: FoundPlace; reason: string | null } => !!c.place && !seen.has(c.place.placeId) && !!seen.add(c.place.placeId))
        .slice(0, 4);
      if (!cards.length) return result("올바른 ref가 없어요. search_places 결과의 ref를 쓰세요.", true);
      cardsShown = true;
      await emitPlaces(cards);
      return result(`장소 카드 ${cards.length}개를 보여줬어요. 사용자가 카드에서 저장하거나 일정에 넣을 수 있어요.`);
    }

    if (block.name === "show_card") {
      if (infoCards >= 4) return result("이번 답변에서는 카드를 더 붙일 수 없어요.", true);
      const card = buildCard(input);
      if (typeof card === "string") return result(card, true);
      infoCards++;
      emit({ t: "card", v: card });
      return result(`${card.kind} 카드를 보여줬어요. 카드 내용을 본문에서 반복하지 마세요.`);
    }

    if (proposals >= 5) return result("이번 답변에서는 제안을 더 만들 수 없어요.", true);

    if (block.name === "propose_place") {
      const query = str(input.query, 120);
      if (!query) return result("장소 이름이 필요해요.", true);
      emit({ t: "status", v: "지도에서 위치를 확인하고 있어요" });
      const [hit] = await searchPlaces(query, center, 1, signal);
      if (!hit) return result(`'${query}'을(를) 지도에서 찾지 못했어요. 사용자에게 찾지 못했다고 알려 주세요.`, true);
      const exists = data.markers.find((m) => m.place_id === hit.placeId);
      if (exists) return result(`'${hit.name}'은(는) 이미 저장된 장소예요 (${refs.ref(exists.id)}).`);
      const date = str(input.date, 10);
      return propose(
        {
          id: crypto.randomUUID(),
          kind: "add_place",
          place: toProposed(hit),
          date: date && days.has(date) ? date : null,
          reason: str(input.reason),
        },
        `${hit.name} 장소 추가`,
      );
    }

    if (block.name === "propose_schedule") {
      const date = str(input.date, 10);
      if (!date || !days.has(date)) return result("여행 기간 안의 날짜(YYYY-MM-DD)가 필요해요.", true);
      const slot = (["spot", "breakfast", "lunch", "dinner"] as const).find((s) => s === input.slot) ?? "spot";
      const marker = refs.marker(str(input.place_ref, 10));
      let place: ProposedPlace | null = null;
      const query = marker ? null : str(input.place_query, 120);
      if (query) {
        emit({ t: "status", v: "지도에서 위치를 확인하고 있어요" });
        const [hit] = await searchPlaces(query, center, 1, signal);
        if (!hit) return result(`'${query}'을(를) 지도에서 찾지 못했어요.`, true);
        const exists = data.markers.find((m) => m.place_id === hit.placeId);
        if (exists) return result(`이미 저장된 장소예요. place_ref로 ${refs.ref(exists.id)}를 쓰세요.`, true);
        place = toProposed(hit);
      }
      const title = marker?.name ?? place?.name ?? str(input.title, 60);
      if (!title) return result("장소나 제목이 필요해요.", true);
      const time = validTime(input.time);
      return propose(
        {
          id: crypto.randomUUID(),
          kind: "add_schedule",
          date,
          time,
          type: slot,
          markerId: marker?.id ?? null,
          place,
          title,
          reason: str(input.reason),
        },
        `${date} ${time ?? ""} ${title}`.trim(),
      );
    }

    if (block.name === "propose_checklist") {
      const title = str(input.title, 40) ?? "준비물";
      const items = (Array.isArray(input.items) ? input.items : [])
        .map((i) => str(i, 60))
        .filter((i): i is string => !!i)
        .slice(0, 15);
      if (!items.length) return result("항목이 필요해요.", true);
      return propose({ id: crypto.randomUUID(), kind: "add_checklist", title, items }, `${title}에 ${items.length}개 항목`);
    }

    return result("알 수 없는 도구예요.", true);
  };

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const stream = llm().messages.stream(
      {
        model: models.smart,
        max_tokens: 1500,
        system: systemPrompt(opts.context),
        tools: TOOLS,
        messages,
      },
      { signal },
    );
    let first = true;
    stream.on("text", (t) => {
      if (first && wrote) emit({ t: "text", v: "\n\n" });
      first = false;
      wrote = true;
      emit({ t: "text", v: t });
    });
    const msg = await stream.finalMessage();
    if (msg.stop_reason !== "tool_use") break;
    const uses = msg.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    const results = await Promise.all(uses.map(runTool));
    messages.push({ role: "assistant", content: msg.content }, { role: "user", content: results });
    emit({ t: "status", v: "답변을 정리하고 있어요" });
  }
  // 검색만 하고 카드를 고르지 않았으면 상위 결과를 카드로 붙인다
  if (!cardsShown && lastFound.length && !signal.aborted) await emitPlaces(lastFound.slice(0, 3).map((place) => ({ place, reason: null })));
}
