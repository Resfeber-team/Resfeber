import { getServerLanguage } from "@/lib/i18n/server";
import "server-only";
import type { TransportLeg, TravelMode } from "@/types/db";

type LatLng = { lat: number; lng: number };
type Place = LatLng & { name: string };

type RoutesResponse = {
  routes?: {
    duration?: string;
    distanceMeters?: number;
    travelAdvisory?: { transitFare?: { currencyCode: string; units?: string; nanos?: number } };
    legs?: { steps?: { travelMode?: string; transitDetails?: { transitLine?: { nameShort?: string; name?: string } } }[] }[];
  }[];
};

const ROUTES_URL = "https://routes.googleapis.com/directions/v2:computeRoutes";

async function computeRoute(from: LatLng, to: LatLng, mode: "TRANSIT" | "WALK" | "DRIVE", departure: Date, key: string) {
  const body: Record<string, unknown> = {
    origin: { location: { latLng: { latitude: from.lat, longitude: from.lng } } },
    destination: { location: { latLng: { latitude: to.lat, longitude: to.lng } } },
    travelMode: mode,
    languageCode: getServerLanguage(),
    units: "METRIC",
  };
  if (mode === "TRANSIT") body.departureTime = departure.toISOString();

  const res = await fetch(ROUTES_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask":
        "routes.duration,routes.distanceMeters,routes.travelAdvisory.transitFare,routes.legs.steps.travelMode,routes.legs.steps.transitDetails.transitLine.nameShort,routes.legs.steps.transitDetails.transitLine.name",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data = (await res.json()) as RoutesResponse;
  return data.routes?.[0] ?? null;
}

const seconds = (d?: string) => (d ? Number(d.replace("s", "")) || 0 : 0);

/** 택시 요금 추정 (통화별 대략적인 기본요금 + 거리요금) */
export function estimateTaxi(currency: string, meters: number): number | null {
  if (currency === "JPY") return Math.round(500 + Math.ceil(Math.max(0, meters - 1096) / 255) * 100);
  if (currency === "KRW") return Math.round(4800 + Math.ceil(Math.max(0, meters - 1600) / 131) * 100);
  if (currency === "TWD") return Math.round(85 + Math.ceil(Math.max(0, meters - 1250) / 200) * 5);
  if (currency === "THB") return Math.round(35 + Math.max(0, meters - 1000) / 1000 * 6.5);
  return null;
}

/** 대중교통 요금 정보가 없을 때 거리 기반 추정 */
function estimateTransit(currency: string, meters: number): number {
  const km = meters / 1000;
  if (currency === "JPY") return Math.round((180 + km * 25) / 10) * 10;
  if (currency === "KRW") return Math.round((1500 + Math.max(0, km - 10) * 20) / 100) * 100;
  return 0;
}

export async function computeLeg(from: Place, to: Place, departure: Date, currency: string, key: string): Promise<TransportLeg> {
  const [transit, walk, drive] = await Promise.all([
    computeRoute(from, to, "TRANSIT", departure, key),
    computeRoute(from, to, "WALK", departure, key),
    computeRoute(from, to, "DRIVE", departure, key),
  ]);

  const walkMin = Math.round(seconds(walk?.duration) / 60);
  const walkM = walk?.distanceMeters ?? 0;
  const transitMin = Math.round(seconds(transit?.duration) / 60);
  const transitM = transit?.distanceMeters ?? 0;
  const fare = transit?.travelAdvisory?.transitFare;
  const fareMatches = fare && fare.currencyCode === currency;
  const transitCost = fareMatches ? Number(fare.units ?? 0) + (fare.nanos ?? 0) / 1e9 : estimateTransit(currency, transitM);
  const transitSteps = (transit?.legs ?? []).flatMap((l) => l.steps ?? []).filter((s) => s.travelMode === "TRANSIT");
  const lines = Array.from(new Set(transitSteps.map((s) => s.transitDetails?.transitLine?.nameShort || s.transitDetails?.transitLine?.name).filter(Boolean) as string[]));
  const driveMin = Math.round(seconds(drive?.duration) / 60);
  const driveM = drive?.distanceMeters ?? 0;
  const taxiCost = drive ? estimateTaxi(currency, driveM) : null;

  const alternatives: TransportLeg["alternatives"] = [];
  if (walk) alternatives.push({ mode: "walk", durationMin: walkMin, cost: 0 });
  if (transit && transitSteps.length > 0) alternatives.push({ mode: "transit", durationMin: transitMin, cost: Math.round(transitCost) });
  if (drive && taxiCost != null) alternatives.push({ mode: "taxi", durationMin: driveMin, cost: taxiCost });

  let mode: TravelMode = "transit";
  if (walk && (walkMin <= 15 || !transit || transitSteps.length === 0)) mode = "walk";
  else if (!transit || transitSteps.length === 0) mode = drive ? "taxi" : "walk";

  const pick = {
    walk: { durationMin: walkMin, distanceM: walkM, cost: 0 },
    transit: { durationMin: transitMin, distanceM: transitM, cost: Math.round(transitCost) },
    taxi: { durationMin: driveMin, distanceM: driveM, cost: taxiCost ?? 0 },
  }[mode];

  return {
    from,
    to,
    mode,
    ...pick,
    transfers: mode === "transit" ? Math.max(0, transitSteps.length - 1) : 0,
    lines: mode === "transit" ? lines : [],
    alternatives,
    estimated: mode === "transit" ? !fareMatches : mode === "taxi",
  };
}
