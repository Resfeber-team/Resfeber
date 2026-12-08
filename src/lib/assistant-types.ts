import type { MarkerCategory, ScheduleType } from "@/types/db";

/** 비서가 제안하는 장소 (서버에서 지도 검색으로 좌표를 확인한 것) */
export type ProposedPlace = {
  placeId: string | null;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  category: MarkerCategory;
};

/** 비서 답변에 붙는 장소 카드 (바로 저장·일정 추가 가능) */
export type PlaceCard = ProposedPlace & {
  rating: number | null;
  ratingCount: number | null;
  kind: string | null;
  openNow: boolean | null;
  /** 이미 저장된 장소면 그 마커 id */
  markerId: string | null;
  reason: string | null;
  /** 대표 사진 (키 없는 공개 URL) */
  photoUrl?: string | null;
  priceLevel?: number | null;
};

export type ShortcutTarget = "exchange" | "transit" | "checklist" | "flights" | "phrases" | "tips" | "report" | "expenses" | "schedule" | "polls";

/** 비서 답변에 끼워 넣는 정보 카드. 날씨·일정·경비는 서버가 실제 데이터로 채운다. */
export type InfoCard =
  | { kind: "places"; places: PlaceCard[] }
  | { kind: "weather"; days: { date: string; dayIndex: number; id: number; description: string; min: number; max: number; pop: number; rain: number }[] }
  | { kind: "day_plan"; date: string; dayIndex: number; items: { time: string | null; title: string; type: ScheduleType }[] }
  | { kind: "budget"; count: number; totalKrw: number | null; byCurrency: { currency: string; amount: number }[]; byCategory: { category: string; krw: number }[]; budget: { amount: number; currency: string } | null }
  | { kind: "phrases"; language: string; lang: string; items: { local: string; pronunciation: string; meaning: string }[] }
  | { kind: "notice"; tone: "info" | "warning" | "tip"; title: string; items: string[] }
  | { kind: "steps"; title: string; items: { title: string; detail: string | null }[] }
  | { kind: "shortcut"; target: ShortcutTarget; note: string | null };

/** 사용자가 눌러야 적용되는 제안 */
export type AssistantAction =
  | {
      id: string;
      kind: "add_place";
      place: ProposedPlace;
      date: string | null;
      reason: string | null;
    }
  | {
      id: string;
      kind: "add_schedule";
      date: string;
      time: string | null;
      type: Extract<ScheduleType, "spot" | "breakfast" | "lunch" | "dinner">;
      /** 이미 저장된 장소 */
      markerId: string | null;
      /** 새로 저장할 장소 */
      place: ProposedPlace | null;
      title: string;
      reason: string | null;
    }
  | { id: string; kind: "add_checklist"; title: string; items: string[] };

export type ActionState = "pending" | "applied" | "dismissed";

/** 대화 스트림 이벤트 (줄 단위 JSON) */
export type ChatEvent = { t: "text"; v: string } | { t: "status"; v: string } | { t: "action"; v: AssistantAction } | { t: "card"; v: InfoCard } | { t: "error"; v: string } | { t: "done" };

export type ChatTurn = { role: "user" | "assistant"; text: string };

export type PlanStop = {
  kind: "place" | "meal";
  time: string;
  meal: "breakfast" | "lunch" | "dinner" | null;
  markerId: string | null;
  name: string;
  note: string;
};
export type PlanResult = {
  summary: string;
  stops: PlanStop[];
  skipped: { markerId: string; name: string; reason: string }[];
};

export type PackingResult = {
  groups: { name: string; items: { content: string; reason: string }[] }[];
  note: string;
};

export type PhraseResult = {
  language: string;
  /** 음성 재생용 BCP 47 언어 코드 */
  lang: string;
  phrases: { korean: string; local: string; pronunciation: string }[];
  tips: string[];
};

export type DiaryResult = {
  title: string;
  summary: string;
  highlights: string[];
};
