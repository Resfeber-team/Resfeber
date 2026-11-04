import { differenceInCalendarDays, eachDayOfInterval, format, parseISO } from "date-fns";
import { ko } from "date-fns/locale";

export function toDate(d: string) {
  return parseISO(d);
}

export function formatDate(d: string | Date, pattern = "M월 d일 (EEE)") {
  return format(typeof d === "string" ? parseISO(d) : d, pattern, { locale: ko });
}

export function formatRange(start: string, end: string) {
  const s = parseISO(start);
  const e = parseISO(end);
  const sameYear = s.getFullYear() === e.getFullYear();
  return `${format(s, "yyyy.M.d", { locale: ko })} – ${format(e, sameYear ? "M.d" : "yyyy.M.d", { locale: ko })}`;
}

export function tripDays(start: string, end: string) {
  return eachDayOfInterval({ start: parseISO(start), end: parseISO(end) }).map((d) => format(d, "yyyy-MM-dd"));
}

export function todayISO() {
  return format(new Date(), "yyyy-MM-dd");
}

export function dDay(start: string) {
  const diff = differenceInCalendarDays(parseISO(start), new Date());
  if (diff > 0) return `D-${diff}`;
  if (diff === 0) return "D-DAY";
  return `D+${Math.abs(diff)}`;
}

export type TripStatus = "upcoming" | "ongoing" | "past";

export function tripStatus(start: string, end: string): TripStatus {
  const today = todayISO();
  if (today < start) return "upcoming";
  if (today > end) return "past";
  return "ongoing";
}
