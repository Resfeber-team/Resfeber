import { Bus, ForkKnife, MapPin, MapPinned, Bed, TrainFront, type AppIcon } from "@/components/icons";
import type { MarkerCategory } from "@/types/db";

export const CATEGORY_META: Record<MarkerCategory, { label: string; color: string; emoji: string; icon: AppIcon }> = {
  spot: { label: "여행지", color: "#6366F1", emoji: "📍", icon: MapPinned },
  restaurant: { label: "식당/카페", color: "#F43F5E", emoji: "🍜", icon: ForkKnife },
  hotel: { label: "숙소", color: "#A855F7", emoji: "🏨", icon: Bed },
  subway: { label: "지하철", color: "#10B981", emoji: "🚇", icon: TrainFront },
  bus: { label: "버스", color: "#F59E0B", emoji: "🚌", icon: Bus },
  other: { label: "기타", color: "#64748B", emoji: "📌", icon: MapPin },
};

export const CATEGORIES = Object.keys(CATEGORY_META) as MarkerCategory[];

export const CURRENCIES = [
  { code: "JPY", label: "일본 엔", symbol: "¥" },
  { code: "KRW", label: "대한민국 원", symbol: "₩" },
  { code: "USD", label: "미국 달러", symbol: "$" },
  { code: "EUR", label: "유로", symbol: "€" },
  { code: "TWD", label: "대만 달러", symbol: "NT$" },
  { code: "THB", label: "태국 바트", symbol: "฿" },
  { code: "VND", label: "베트남 동", symbol: "₫" },
  { code: "CNY", label: "중국 위안", symbol: "¥" },
  { code: "HKD", label: "홍콩 달러", symbol: "HK$" },
  { code: "SGD", label: "싱가포르 달러", symbol: "S$" },
  { code: "GBP", label: "영국 파운드", symbol: "£" },
] as const;

export function currencySymbol(code: string) {
  return CURRENCIES.find((c) => c.code === code)?.symbol ?? code;
}

export function formatMoney(amount: number, currency: string) {
  const digits = currency === "KRW" || currency === "JPY" || currency === "VND" ? 0 : 2;
  return `${currencySymbol(currency)}${amount.toLocaleString("ko-KR", { maximumFractionDigits: digits, minimumFractionDigits: 0 })}`;
}
