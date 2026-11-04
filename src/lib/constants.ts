import type { MarkerCategory } from "@/types/db";

export const CATEGORY_META: Record<MarkerCategory, { label: string; color: string; emoji: string }> = {
  spot: { label: "여행지", color: "#6366F1", emoji: "📍" },
  restaurant: { label: "식당/카페", color: "#E74C3C", emoji: "🍜" },
  hotel: { label: "숙소", color: "#8E44AD", emoji: "🏨" },
  subway: { label: "지하철", color: "#27AE60", emoji: "🚇" },
  bus: { label: "버스", color: "#F39C12", emoji: "🚌" },
  other: { label: "기타", color: "#95A5A6", emoji: "📌" },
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
