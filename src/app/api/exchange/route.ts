import { NextResponse } from "next/server";

// API 키가 없거나 호출이 실패했을 때 쓰는 대략적인 USD 기준 환율
const FALLBACK_RATES: Record<string, number> = {
  USD: 1,
  KRW: 1380,
  JPY: 150,
  EUR: 0.92,
  TWD: 32,
  THB: 36,
  VND: 25000,
  CNY: 7.2,
  HKD: 7.8,
  SGD: 1.34,
  GBP: 0.78,
};

export const revalidate = 3600;

export async function GET() {
  const appId = process.env.OPEN_EXCHANGE_RATES_APP_ID;
  if (appId) {
    try {
      const res = await fetch(`https://openexchangerates.org/api/latest.json?app_id=${appId}`, { next: { revalidate: 3600 } });
      if (res.ok) {
        const data = (await res.json()) as { timestamp: number; rates: Record<string, number> };
        return NextResponse.json({ base: "USD", rates: data.rates, timestamp: data.timestamp * 1000, source: "live" });
      }
    } catch {
      // 아래 기본값으로 대체
    }
  }
  return NextResponse.json({ base: "USD", rates: FALLBACK_RATES, timestamp: Date.now(), source: "fallback" });
}
