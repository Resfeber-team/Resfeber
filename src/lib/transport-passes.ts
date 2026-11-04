import type { PassComparison } from "@/types/db";

type PassDef = { name: string; price: number; currency: string; note: string; days: number };
type Region = { key: string; keywords: string[]; center: { lat: number; lng: number }; radiusKm: number; passes: PassDef[] };

// 대표 교통 패스 (가격은 참고용, 변동 가능)
const REGIONS: Region[] = [
  {
    key: "tokyo",
    keywords: ["도쿄", "東京", "tokyo"],
    center: { lat: 35.6812, lng: 139.7671 },
    radiusKm: 40,
    passes: [
      { name: "도쿄 서브웨이 티켓 24시간", price: 800, currency: "JPY", note: "도쿄메트로 + 도에이 지하철", days: 1 },
      { name: "도쿄 서브웨이 티켓 48시간", price: 1200, currency: "JPY", note: "도쿄메트로 + 도에이 지하철", days: 2 },
      { name: "도쿄 서브웨이 티켓 72시간", price: 1500, currency: "JPY", note: "도쿄메트로 + 도에이 지하철", days: 3 },
    ],
  },
  {
    key: "osaka",
    keywords: ["오사카", "大阪", "osaka"],
    center: { lat: 34.6937, lng: 135.5023 },
    radiusKm: 30,
    passes: [
      { name: "오사카 주유패스 1일권", price: 3300, currency: "JPY", note: "지하철·버스 무제한 + 관광지 무료입장", days: 1 },
      { name: "오사카 메트로 엔조이 에코카드", price: 820, currency: "JPY", note: "평일 지하철·버스 1일 무제한", days: 1 },
    ],
  },
  {
    key: "kyoto",
    keywords: ["교토", "京都", "kyoto"],
    center: { lat: 35.0116, lng: 135.7681 },
    radiusKm: 25,
    passes: [{ name: "교토 지하철·버스 1일권", price: 1100, currency: "JPY", note: "시영 지하철 + 시버스", days: 1 }],
  },
  {
    key: "fukuoka",
    keywords: ["후쿠오카", "福岡", "fukuoka"],
    center: { lat: 33.5902, lng: 130.4017 },
    radiusKm: 25,
    passes: [{ name: "후쿠오카 지하철 1일 승차권", price: 640, currency: "JPY", note: "시영 지하철 전 노선", days: 1 }],
  },
];

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function findRegion(destination: string | null, point: { lat: number; lng: number } | null) {
  const d = (destination ?? "").toLowerCase();
  const byName = REGIONS.find((r) => r.keywords.some((k) => d.includes(k.toLowerCase())));
  if (byName) return byName;
  if (point) return REGIONS.find((r) => distanceKm(r.center, point) <= r.radiusKm) ?? null;
  return null;
}

/** 하루 대중교통 비용과 1일권 가격 비교 */
export function comparePasses(destination: string | null, point: { lat: number; lng: number } | null, transitCost: number, currency: string): PassComparison[] {
  const region = findRegion(destination, point);
  if (!region) return [];
  return region.passes
    .filter((p) => p.currency === currency && p.days === 1)
    .map((p) => ({ name: p.name, price: p.price, currency: p.currency, note: p.note, saving: transitCost - p.price }));
}

export function regionPasses(destination: string | null, point: { lat: number; lng: number } | null) {
  return findRegion(destination, point)?.passes ?? [];
}

export { distanceKm };
