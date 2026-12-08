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
};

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
export type ChatEvent = { t: "text"; v: string } | { t: "status"; v: string } | { t: "action"; v: AssistantAction } | { t: "places"; v: PlaceCard[] } | { t: "error"; v: string } | { t: "done" };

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
