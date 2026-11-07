import "server-only";
import { generateJson } from "@/lib/server/llm";
import { dayLabel, hhmm, markerRefs, placeLine, scheduleLine, weatherLine, type TripData } from "@/lib/server/ai/context";
import { isMeal } from "@/lib/schedule";
import { tripDays } from "@/lib/date";
import type { DailyWeather } from "@/app/api/weather/route";
import type { DiaryResult, PackingResult, PhraseResult, PlanResult, PlanStop } from "@/lib/assistant-types";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const NO_STYLE = "마크다운, 이모지는 쓰지 마.";

// ---------------- 자동 일정 짜기 ----------------

type RawPlan = {
  summary: string;
  stops: {
    kind: "place" | "meal";
    ref: string;
    meal: "breakfast" | "lunch" | "dinner" | "";
    time: string;
    note: string;
  }[];
  skipped: { ref: string; reason: string }[];
};

/** 하루 일정을 장소·식사 순서와 시간으로 짠다. 저장된 장소(P 코드)만 쓴다 */
export async function generateDayPlan(
  data: TripData,
  date: string,
  forecast: DailyWeather[],
  wish: string | null,
  signal?: AbortSignal,
): Promise<PlanResult | null> {
  const { trip, markers, schedule, flights } = data;
  const refs = markerRefs(markers);
  const scheduledAnywhere = new Set(schedule.map((s) => s.marker_id).filter(Boolean));
  const dayItems = schedule.filter((s) => s.date === date);
  const dayMarkerIds = new Set(dayItems.map((s) => s.marker_id).filter(Boolean));

  const forDay = markers.filter((m) => m.category !== "subway" && m.category !== "bus" && (m.date_tag === date || dayMarkerIds.has(m.id)));
  const floating = markers.filter(
    (m) => !m.date_tag && !scheduledAnywhere.has(m.id) && m.category !== "hotel" && m.category !== "subway" && m.category !== "bus",
  );
  const hotels = markers.filter((m) => m.category === "hotel" && !forDay.includes(m));
  if (forDay.length + floating.length === 0) return null;

  const candidateRefs = [...forDay, ...floating].map((m) => refs.ref(m.id)!).filter(Boolean);
  const flightById = new Map(flights.map((f) => [f.id, f]));
  const fixed = dayItems.filter((s) => s.type === "flight" || s.type === "checkin");
  const weather = forecast.find((w) => w.date === date);

  const prompt = [
    `여행지: ${trip.destination ?? "미정"} / 날짜: ${date} (${dayLabel(trip, date)}, 여행 ${tripDays(trip.start_date, trip.end_date).length}일 중)`,
    weather ? `날씨 예보: ${weatherLine(weather)}` : "날씨 예보: 없음",
    `\n[이 날 가기로 한 장소] (가능하면 모두 넣기)`,
    ...(forDay.length ? forDay.map((m) => `- ${placeLine(m, refs.ref(m.id))}`) : ["- 없음"]),
    `\n[아직 날짜를 정하지 않은 장소] (동선이 맞고 시간이 남을 때만 넣기)`,
    ...(floating.length ? floating.slice(0, 40).map((m) => `- ${placeLine(m, refs.ref(m.id))}`) : ["- 없음"]),
    `\n[숙소] (출발·복귀 기준점, 일정에 넣지 않기)`,
    ...(hotels.length ? hotels.map((m) => `- ${placeLine(m, refs.ref(m.id))}`) : ["- 없음"]),
    `\n[바꿀 수 없는 일정]`,
    ...(fixed.length ? fixed.map((s) => `- ${scheduleLine(s, null, null, s.flight_id ? flightById.get(s.flight_id) : undefined)}`) : ["- 없음"]),
    `\n[현재 식사 칸]`,
    ...dayItems
      .filter((s) => isMeal(s.type))
      .map((s) => {
        const m = s.marker_id ? markers.find((x) => x.id === s.marker_id) : null;
        return `- ${s.type} ${hhmm(s.time) ?? ""} ${m ? `${m.name} (${refs.ref(m.id)}, 이미 정해짐)` : s.title ? `${s.title} (이미 정해짐)` : "비어 있음"}`;
      }),
    wish ? `\n[사용자 요청] ${wish.slice(0, 300)}` : "",
  ].join("\n");

  const raw = await generateJson<RawPlan>({
    signal,
    system: `너는 여행 일정 플래너야. 주어진 장소(P 코드)만 써서 하루 동선을 짜.
- 좌표가 가까운 장소끼리 묶어서 이동이 적은 순서로 배치해. 숙소가 있으면 숙소에서 출발해 숙소로 돌아온다고 생각해.
- 아침(breakfast)·점심(lunch)·저녁(dinner) 식사 칸을 각각 한 번씩 꼭 넣어. 식당 분류 장소가 동선에 맞으면 그 식사 칸의 ref로 쓰고, 없으면 ref를 빈 문자열로 둬.
- 장소(kind=place)의 ref는 반드시 목록에 있는 P 코드여야 하고, 같은 장소를 두 번 넣지 마.
- 시간은 HH:MM 24시간제. 보통 08:00~21:30 사이로, 장소별 머무는 시간과 이동 시간을 고려해 현실적으로 잡아. 바꿀 수 없는 일정(항공편 등) 시간과 겹치지 않게 해.
- 비 예보가 있으면 실내 장소를 비 오는 시간대로 옮기는 식으로 반영해.
- note는 15자 안팎의 짧은 이유(예: "숙소에서 가까워요", "비 오는 오후엔 실내").
- 넣지 못한 '이 날 가기로 한 장소'는 skipped에 이유와 함께 적어.
- summary는 하루 흐름을 한국어 해요체 1~2문장으로. ${NO_STYLE}`,
    content: prompt,
    schema: {
      type: "object",
      properties: {
        summary: { type: "string" },
        stops: {
          type: "array",
          items: {
            type: "object",
            properties: {
              kind: { type: "string", enum: ["place", "meal"] },
              ref: { type: "string", enum: ["", ...candidateRefs] },
              meal: {
                type: "string",
                enum: ["", "breakfast", "lunch", "dinner"],
              },
              time: { type: "string" },
              note: { type: "string" },
            },
            required: ["kind", "ref", "meal", "time", "note"],
            additionalProperties: false,
          },
        },
        skipped: {
          type: "array",
          items: {
            type: "object",
            properties: { ref: { type: "string" }, reason: { type: "string" } },
            required: ["ref", "reason"],
            additionalProperties: false,
          },
        },
      },
      required: ["summary", "stops", "skipped"],
      additionalProperties: false,
    },
    maxTokens: 3000,
  });

  // 모델 출력 검증: 알 수 없는 장소·중복·잘못된 시간 제거
  const seenRefs = new Set<string>();
  const seenMeals = new Set<string>();
  const stops: PlanStop[] = [];
  for (const s of raw.stops ?? []) {
    if (!TIME_RE.test(s.time) || dayItems.some((i) => i.type === "checkin" && i.marker_id && i.marker_id === refs.marker(s.ref)?.id)) continue;
    const marker = s.ref ? refs.marker(s.ref) : null;
    if (s.kind === "meal") {
      if (!s.meal || seenMeals.has(s.meal)) continue;
      seenMeals.add(s.meal);
      if (marker && seenRefs.has(s.ref)) continue;
      if (marker) seenRefs.add(s.ref);
      const label = { breakfast: "아침", lunch: "점심", dinner: "저녁" }[s.meal];
      stops.push({
        kind: "meal",
        meal: s.meal,
        time: s.time,
        markerId: marker?.id ?? null,
        name: marker?.name ?? label,
        note: s.note.slice(0, 40),
      });
      continue;
    }
    if (!marker || seenRefs.has(s.ref) || !candidateRefs.includes(s.ref)) continue;
    seenRefs.add(s.ref);
    stops.push({
      kind: "place",
      meal: null,
      time: s.time,
      markerId: marker.id,
      name: marker.name,
      note: s.note.slice(0, 40),
    });
  }
  stops.sort((a, b) => a.time.localeCompare(b.time));

  const skipped = forDay
    .filter((m) => m.category !== "hotel" && !stops.some((s) => s.markerId === m.id))
    .map((m) => ({
      markerId: m.id,
      name: m.name,
      reason: raw.skipped?.find((x) => refs.marker(x.ref)?.id === m.id)?.reason.slice(0, 60) ?? "시간이 맞지 않아 뺐어요",
    }));

  return { summary: raw.summary?.slice(0, 300) ?? "", stops, skipped };
}

// ---------------- 준비물 추천 ----------------

export async function generatePacking(data: TripData, forecast: DailyWeather[], memberCount: number, signal?: AbortSignal): Promise<PackingResult> {
  const { trip, flights, checklists } = data;
  const days = tripDays(trip.start_date, trip.end_date);
  const inTrip = forecast.filter((w) => w.date >= trip.start_date && w.date <= trip.end_date);
  const existing = checklists.flatMap((c) => (c.checklist_items ?? []).map((i) => i.content)).slice(0, 150);
  const prompt = [
    `여행지: ${trip.destination ?? "미정"} / 기간: ${trip.start_date} ~ ${trip.end_date} (${days.length}일) / 인원 ${memberCount}명 / 현지 통화 ${trip.currency}`,
    inTrip.length ? `여행 기간 날씨 예보:\n${inTrip.map((w) => `- ${weatherLine(w)}`).join("\n")}` : "여행 기간 예보: 아직 없음 (예보는 5일 뒤까지만 나와요)",
    flights.length
      ? `항공편:\n${flights.map((f) => `- ${f.flight_number} ${f.departure_airport}→${f.arrival_airport} 출발 ${f.departure_time.slice(0, 16)} 도착 ${f.arrival_time.slice(0, 16)}`).join("\n")}`
      : "항공편: 등록 안 됨",
    existing.length ? `이미 체크리스트에 있는 항목 (빼고 추천):\n${existing.join(", ")}` : "",
  ].join("\n\n");

  const raw = await generateJson<PackingResult>({
    signal,
    fast: true,
    system: `너는 여행 준비물 도우미야. 여행지, 날짜, 날씨 예보, 항공편을 보고 챙길 물건을 추천해.
- 4~6개 묶음(예: 서류·결제, 옷, 전자기기, 세면·건강, 날씨 대비, 기내)으로 나누고 전체 15~30개.
- 항목 content는 짧은 명사구(예: "접이식 우산", "110V 변환 플러그"). 여행지 국가의 전압·플러그처럼 확실한 것만 구체적으로 써.
- reason은 20자 안팎으로, 예보·항공편·여행지 등 근거를 짧게. 예보가 없으면 그 계절의 일반적인 날씨라고 밝혀.
- 이미 체크리스트에 있는 항목과 같은 뜻의 항목은 빼.
- note는 한국어 해요체 한 문장 요약. ${NO_STYLE}`,
    content: prompt,
    schema: {
      type: "object",
      properties: {
        groups: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    content: { type: "string" },
                    reason: { type: "string" },
                  },
                  required: ["content", "reason"],
                  additionalProperties: false,
                },
              },
            },
            required: ["name", "items"],
            additionalProperties: false,
          },
        },
        note: { type: "string" },
      },
      required: ["groups", "note"],
      additionalProperties: false,
    },
  });
  return {
    note: raw.note?.slice(0, 200) ?? "",
    groups: (raw.groups ?? [])
      .map((g) => ({
        name: g.name.slice(0, 20),
        items: g.items
          .filter((i) => i.content?.trim())
          .map((i) => ({
            content: i.content.trim().slice(0, 60),
            reason: i.reason?.slice(0, 60) ?? "",
          })),
      }))
      .filter((g) => g.items.length),
  };
}

// ---------------- 여행 회화 ----------------

export async function generatePhrases(destination: string | null, query: string, signal?: AbortSignal): Promise<PhraseResult> {
  const raw = await generateJson<PhraseResult>({
    signal,
    fast: true,
    system: `너는 여행 회화 도우미야. 여행지 현지에서 바로 쓸 수 있는 짧은 표현을 알려 줘.
- 여행지의 주 언어를 쓰고, 여행지가 한국이거나 정해지지 않았으면 영어를 써.
- phrases는 3~5개. korean은 한국어 뜻, local은 현지어 원문(현지 문자), pronunciation은 한국 사람이 읽기 쉬운 한글 발음.
- 정중하고 짧은 표현 위주로. 상황에 꼭 필요한 것부터.
- tips는 그 상황에서 알아두면 좋은 현지 매너·주의점 1~3개, 해요체 한 문장씩.
- language는 언어 이름(한국어로, 예: 일본어), lang은 음성 재생용 BCP 47 코드(예: ja-JP, zh-TW, en-US, th-TH). ${NO_STYLE}`,
    content: `여행지: ${destination ?? "미정"}\n하고 싶은 말이나 상황: ${query.slice(0, 200)}`,
    schema: {
      type: "object",
      properties: {
        language: { type: "string" },
        lang: { type: "string" },
        phrases: {
          type: "array",
          items: {
            type: "object",
            properties: {
              korean: { type: "string" },
              local: { type: "string" },
              pronunciation: { type: "string" },
            },
            required: ["korean", "local", "pronunciation"],
            additionalProperties: false,
          },
        },
        tips: { type: "array", items: { type: "string" } },
      },
      required: ["language", "lang", "phrases", "tips"],
      additionalProperties: false,
    },
    maxTokens: 1500,
  });
  return {
    language: raw.language?.slice(0, 20) || "현지어",
    lang: /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(raw.lang ?? "") ? raw.lang : "en-US",
    phrases: (raw.phrases ?? []).filter((p) => p.local?.trim()).slice(0, 6),
    tips: (raw.tips ?? []).slice(0, 3),
  };
}

// ---------------- 여행 일기 ----------------

/** 하루 기록 재료. 일정도 사진도 없으면 null */
export function diaryFacts(data: TripData, date: string) {
  const { trip, markers, schedule, photos, expenses } = data;
  const markerById = new Map(markers.map((m) => [m.id, m]));
  const items = schedule.filter((s) => s.date === date && (s.marker_id || s.title) && s.type !== "flight");
  const dayPhotos = photos.filter((p) => (p.taken_at ?? p.created_at).slice(0, 10) === date);
  if (items.length === 0 && dayPhotos.length === 0) return null;

  const photoPlaces = new Map<string, number>();
  dayPhotos.forEach((p) => {
    const name = p.marker_id ? markerById.get(p.marker_id)?.name : null;
    if (name) photoPlaces.set(name, (photoPlaces.get(name) ?? 0) + 1);
  });
  const captions = dayPhotos
    .map((p) => p.caption?.trim())
    .filter(Boolean)
    .slice(0, 20) as string[];
  const dayExpenses = expenses.filter((e) => e.created_at.slice(0, 10) === date && e.description).slice(0, 15);

  return [
    `여행: ${trip.name} / ${trip.destination ?? ""} / ${date} (${dayLabel(trip, date)})`,
    `일정(계획):\n${items.map((s) => `- ${scheduleLine(s, s.marker_id ? (markerById.get(s.marker_id)?.name ?? null) : null, null)}`).join("\n") || "- 없음"}`,
    `사진: ${dayPhotos.length}장${
      photoPlaces.size
        ? ` (찍은 장소: ${Array.from(photoPlaces.entries())
            .map(([n, c]) => `${n} ${c}장`)
            .join(", ")})`
        : ""
    }`,
    captions.length ? `사진 설명:\n${captions.map((c) => `- ${c.slice(0, 100)}`).join("\n")}` : "",
    dayExpenses.length ? `그날 쓴 경비 메모: ${dayExpenses.map((e) => e.description).join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export async function generateDiary(facts: string, past: boolean, signal?: AbortSignal): Promise<DiaryResult> {
  const raw = await generateJson<DiaryResult>({
    signal,
    fast: true,
    system: `너는 친구들의 여행 일기를 대신 써 주는 기록가야. 주어진 사실만으로 짧은 하루 기록을 써.
- "우리"의 시점, 한국어 해요체. 따뜻하지만 과장 없이.
- 일정은 계획일 뿐이라 실제로 했는지 모를 수 있어. 사진을 찍은 장소는 다녀온 곳으로, 사진이 없는 일정은 "일정에 있던 곳"처럼 조심스럽게 써.
- 사실에 없는 사건, 음식 맛, 사람, 감정은 지어내지 마.
- ${past ? "이미 지난 날이야." : "아직 오지 않았거나 진행 중인 날이야. 계획을 소개하는 말투로 써."}
- title은 20자 이내, summary는 2~3문장, highlights는 2~4개의 짧은 문장. ${NO_STYLE}`,
    content: facts,
    schema: {
      type: "object",
      properties: {
        title: { type: "string" },
        summary: { type: "string" },
        highlights: { type: "array", items: { type: "string" } },
      },
      required: ["title", "summary", "highlights"],
      additionalProperties: false,
    },
    maxTokens: 1000,
  });
  return {
    title: raw.title?.slice(0, 40) ?? "",
    summary: raw.summary?.slice(0, 400) ?? "",
    highlights: (raw.highlights ?? []).slice(0, 4),
  };
}
