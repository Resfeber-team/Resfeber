import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { ko } from "date-fns/locale";
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Hoodie,
  Moon,
  Sparkles,
  Sun,
  Sunglasses,
  ThermometerCold,
  ThermometerHot,
  Umbrella,
  Wind,
  type AppIcon,
} from "@/components/icons";
import type { CurrentWeather, DailyWeather, HourlyWeather } from "@/app/api/weather/route";

export type ConditionKind = "clear" | "partly" | "cloudy" | "rain" | "snow" | "thunder" | "fog";

export type Condition = {
  kind: ConditionKind;
  Icon: AppIcon;
  label: string;
  /** 히어로 카드 배경 (위→아래) */
  gradient: [string, string, string];
  /** 어두운 배경 위 강조색 */
  accent: string;
  /** 밝은 배경 위 아이콘 색 */
  tint: string;
};

const RAIN_LABEL: Record<number, string> = { 500: "약한 비", 501: "비", 502: "강한 비", 503: "폭우", 504: "폭우", 511: "어는 비", 520: "소나기", 521: "소나기", 522: "강한 소나기", 531: "소나기" };
const FOG_LABEL: Record<number, string> = { 701: "옅은 안개", 711: "연기", 721: "실안개", 731: "황사", 741: "안개", 751: "모래바람", 761: "먼지", 762: "화산재", 771: "돌풍", 781: "토네이도" };

/** OpenWeatherMap 날씨 코드 → 아이콘·이름·색 */
export function conditionFor(id: number, night = false): Condition {
  if (id >= 200 && id < 300)
    return { kind: "thunder", Icon: CloudLightning, label: "뇌우", gradient: ["#1E1B3A", "#3B2A6B", "#5B4A99"], accent: "#C4B5FD", tint: "#7C3AED" };
  if (id >= 300 && id < 400)
    return {
      kind: "rain",
      Icon: CloudRain,
      label: "이슬비",
      gradient: night ? ["#0F172A", "#1E293B", "#334155"] : ["#3F5373", "#5D7393", "#8EA2BD"],
      accent: "#7DD3FC",
      tint: "#0EA5E9",
    };
  if (id >= 500 && id < 600)
    return {
      kind: "rain",
      Icon: CloudRain,
      label: RAIN_LABEL[id] ?? "비",
      gradient: night ? ["#0B1222", "#1A2638", "#2C3B52"] : ["#2F4260", "#4A5E7E", "#7489A6"],
      accent: "#7DD3FC",
      tint: "#0EA5E9",
    };
  if (id >= 600 && id < 700)
    return {
      kind: "snow",
      Icon: CloudSnow,
      label: id === 600 ? "약한 눈" : id === 602 ? "폭설" : id >= 611 && id <= 616 ? "진눈깨비" : "눈",
      gradient: night ? ["#1A2238", "#2F3B58", "#4A5878"] : ["#6B7FA3", "#93A6C6", "#C3D1E6"],
      accent: "#E0F2FE",
      tint: "#38BDF8",
    };
  if (id >= 700 && id < 800)
    return {
      kind: "fog",
      Icon: id === 771 || id === 781 ? Wind : CloudFog,
      label: FOG_LABEL[id] ?? "안개",
      gradient: night ? ["#1C1F2B", "#33384A", "#4A5063"] : ["#6E7587", "#9096A5", "#B4B8C2"],
      accent: "#E5E7EB",
      tint: "#8A90A2",
    };
  if (id === 800)
    return night
      ? { kind: "clear", Icon: Moon, label: "맑음", gradient: ["#070B26", "#1A1F5C", "#3A3A8C"], accent: "#C7D2FE", tint: "#6366F1" }
      : { kind: "clear", Icon: Sun, label: "맑음", gradient: ["#1565D8", "#3B8EF0", "#7CC4FF"], accent: "#FCD34D", tint: "#F59E0B" };
  if (id === 801 || id === 802)
    return {
      kind: "partly",
      Icon: night ? CloudMoon : CloudSun,
      label: id === 801 ? "구름 조금" : "구름 많음",
      gradient: night ? ["#0E1433", "#252F63", "#414C85"] : ["#2B6CD0", "#5896E6", "#9AC2F2"],
      accent: night ? "#C7D2FE" : "#FDE68A",
      tint: night ? "#6366F1" : "#F59E0B",
    };
  return {
    kind: "cloudy",
    Icon: Cloud,
    label: id === 803 ? "구름 많음" : "흐림",
    gradient: night ? ["#121829", "#262F48", "#3C4664"] : ["#4A5B78", "#6F819D", "#9CABC1"],
    accent: "#E2E8F0",
    tint: "#8391A7",
  };
}

/** 기온 → 범위 막대 색 */
export function tempColor(t: number) {
  const stops: [number, string][] = [
    [-10, "#818CF8"],
    [0, "#60A5FA"],
    [10, "#2DD4BF"],
    [18, "#A3E635"],
    [24, "#FACC15"],
    [30, "#FB923C"],
    [36, "#EF4444"],
  ];
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return stops[i][1];
  return stops[stops.length - 1][1];
}

/** 야외 활동이 불편한 시간대 */
export function outdoorUnfriendly(h: HourlyWeather) {
  return h.pop >= 50 || (h.id >= 200 && h.id < 300) || h.temp >= 33 || h.feels <= -5;
}

type SlotTime = { hour: number; minute?: number };

/** 예보 구간 시작 시각 (분) */
const slotMinutes = (h: SlotTime) => h.hour * 60 + (h.minute ?? 0);

/** "15시", 30·45분 시차 지역은 "11:30" */
export const hourLabel = (h: SlotTime) => (h.minute ? `${h.hour}:${String(h.minute).padStart(2, "0")}` : `${h.hour}시`);

/** 일정 시각("HH:mm[:ss]")에 해당하는 3시간 예보 */
export function hourAt(hourly: HourlyWeather[], date: string, time: string) {
  const target = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const same = hourly.filter((h) => h.date === date);
  const slot = same.find((h) => slotMinutes(h) <= target && target < slotMinutes(h) + 180);
  if (slot) return slot;
  const gap = (h: HourlyWeather) => Math.abs(slotMinutes(h) - target);
  const nearest = [...same].sort((a, b) => gap(a) - gap(b))[0];
  return nearest && gap(nearest) <= 180 ? nearest : null;
}

export type WeatherTip = { key: string; Icon: AppIcon; text: string; tone: "rain" | "hot" | "cold" | "info" | "good" };

export const TIP_TONE: Record<WeatherTip["tone"], { bg: string; fg: string }> = {
  rain: { bg: "#E0F2FE", fg: "#0284C7" },
  hot: { bg: "#FFEDE8", fg: "#E8532F" },
  cold: { bg: "#EEF0FF", fg: "#4F46E5" },
  info: { bg: "#F2F3F8", fg: "#6B7185" },
  good: { bg: "#E7F8EF", fg: "#0E9F5B" },
};

/** 그날 날씨로 준비물·주의사항 안내 */
export function weatherTips(day: DailyWeather, hours: HourlyWeather[] = [], current?: CurrentWeather | null): WeatherTip[] {
  const tips: WeatherTip[] = [];
  const cond = conditionFor(day.id);
  const firstWet = hours.find((h) => h.pop >= 50);

  if (cond.kind === "thunder") tips.push({ key: "thunder", Icon: CloudLightning, text: "천둥번개 예보가 있어요 · 야외 활동은 줄여 주세요", tone: "rain" });
  if (cond.kind === "snow" && day.precip) tips.push({ key: "snow", Icon: CloudSnow, text: "눈 소식이 있어요 · 미끄럼에 주의하세요", tone: "cold" });
  else if (day.pop >= 50)
    tips.push({ key: "umbrella", Icon: Umbrella, text: `우산 챙기세요 · ${firstWet ? `${hourLabel(firstWet)}쯤 ` : ""}강수확률 ${day.pop}%`, tone: "rain" });
  else if (day.pop >= 30) tips.push({ key: "umbrella-maybe", Icon: Umbrella, text: `작은 우산이 있으면 좋아요 · 강수확률 ${day.pop}%`, tone: "rain" });

  if (day.max >= 30) tips.push({ key: "hot", Icon: ThermometerHot, text: "더위 주의 · 물을 자주 마시고 그늘에서 쉬어 가요", tone: "hot" });
  if (day.min <= 0) tips.push({ key: "cold", Icon: ThermometerCold, text: "많이 추워요 · 두꺼운 외투와 장갑을 챙기세요", tone: "cold" });
  else if (day.max - day.min >= 10) tips.push({ key: "range", Icon: Hoodie, text: `일교차가 ${day.max - day.min}°나 돼요 · 겉옷을 챙기세요`, tone: "cold" });
  else if (day.max <= 8) tips.push({ key: "chilly", Icon: Hoodie, text: "쌀쌀해요 · 따뜻하게 입고 나가세요", tone: "cold" });

  if ((cond.kind === "clear" || cond.kind === "partly") && day.max >= 25 && day.pop < 50)
    tips.push({ key: "uv", Icon: Sunglasses, text: "햇볕이 강해요 · 선크림과 선글라스를 챙기세요", tone: "hot" });
  if (current && current.wind >= 10) tips.push({ key: "wind", Icon: Wind, text: `바람이 강해요 · 초속 ${Math.round(current.wind)}m`, tone: "info" });

  if (tips.length === 0) {
    const good = day.pop < 30 && day.max >= 12 && day.max <= 28;
    tips.push(
      good
        ? { key: "good", Icon: Sparkles, text: "돌아다니기 좋은 날씨예요", tone: "good" }
        : { key: "plain", Icon: cond.kind === "clear" ? Sun : Cloud, text: `${cond.label} · 특별히 챙길 건 없어요`, tone: "info" }
    );
  }
  return tips;
}

/** "Day 2 · 11.9 (일)" 형식의 날짜 이름 */
export function dayLabel(date: string, tripDays: string[], localToday?: string) {
  const idx = tripDays.indexOf(date);
  const short = format(parseISO(date), "M.d (EEE)", { locale: ko });
  const head = date === localToday ? "오늘" : idx >= 0 ? `Day ${idx + 1}` : format(parseISO(date), "EEEE", { locale: ko });
  return { head, short, full: idx >= 0 ? `Day ${idx + 1} · ${short}` : short, tripDay: idx >= 0 ? idx + 1 : null };
}

export function daysBetween(from: string, to: string) {
  return differenceInCalendarDays(parseISO(to), parseISO(from));
}

/** 5일 예보 범위 밖의 날짜를 언제부터 볼 수 있는지 */
export function forecastAvailableFrom(date: string) {
  return format(addDays(parseISO(date), -4), "M.d", { locale: ko });
}

export const timeOf = (localIso: string | null | undefined) => (localIso ? localIso.slice(11, 16) : null);
