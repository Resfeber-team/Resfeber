export type Period = {
  open: { day: number; hour: number; minute: number };
  close: { day: number; hour: number; minute: number } | null;
};

export type OpenState = "open" | "closing_soon" | "closed" | "unknown";

const WEEK = 7 * 24 * 60;

/** 요일(0=일)과 하루 중 분(minute)으로 영업 상태를 계산한다 */
export function stateAt(periods: Period[] | null | undefined, day: number, minuteOfDay: number): { state: OpenState; minutesLeft?: number } {
  if (!periods || periods.length === 0) return { state: "unknown" };
  const now = day * 1440 + minuteOfDay;
  for (const p of periods) {
    const start = p.open.day * 1440 + p.open.hour * 60 + p.open.minute;
    let end = p.close ? p.close.day * 1440 + p.close.hour * 60 + p.close.minute : start + WEEK;
    if (end <= start) end += WEEK;
    for (const t of [now, now + WEEK]) {
      if (t >= start && t < end) {
        const left = end - t;
        return { state: left <= 60 ? "closing_soon" : "open", minutesLeft: left };
      }
    }
  }
  return { state: "closed" };
}

/** 장소 현지 시간 기준 현재 상태 */
export function stateNow(periods: Period[] | null | undefined, utcOffsetMinutes: number | null | undefined) {
  const local = new Date(Date.now() + (utcOffsetMinutes ?? -new Date().getTimezoneOffset()) * 60000);
  return stateAt(periods, local.getUTCDay(), local.getUTCHours() * 60 + local.getUTCMinutes());
}

/** 특정 날짜(yyyy-MM-dd) + 시간(HH:mm)의 상태 — 날짜·시간은 현지 기준으로 입력된 값으로 본다 */
export function stateOn(periods: Period[] | null | undefined, date: string, time: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return stateAt(periods, day, hh * 60 + mm);
}

export const OPEN_STATE_META: Record<OpenState, { label: string; className: string }> = {
  open: { label: "영업 중", className: "bg-success/15 text-success" },
  closing_soon: { label: "곧 마감", className: "bg-accent/15 text-accent" },
  closed: { label: "영업 종료", className: "bg-danger/15 text-danger" },
  unknown: { label: "영업시간 정보 없음", className: "bg-ink-muted/10 text-ink-muted" },
};
