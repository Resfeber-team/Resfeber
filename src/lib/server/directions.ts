import { getServerLanguage } from "@/lib/i18n/server";
import "server-only";
import { inJapan } from "@/lib/server/odpt";
import { requestTransitous } from "@/lib/server/transitous";
import { FARE_MODEL_VERSION, currencyAt, estimateStepFare, sumFares, type Fare } from "@/lib/transport-fares";

export type DirectionsMode = "TRANSIT" | "WALK" | "DRIVE";
type LatLng = { lat: number; lng: number };

export type TransitInfo = {
  line: string;
  lineName: string | null;
  color: string | null;
  textColor: string | null;
  vehicle: string | null;
  vehicleName: string | null;
  vehicleIcon: string | null;
  headsign: string | null;
  departureStop: string | null;
  /** 승차 정류장 좌표 (실시간 운행 정보 조회용) */
  departureLocation: { lat: number; lng: number } | null;
  arrivalStop: string | null;
  departureTime: string | null;
  arrivalTime: string | null;
  stopCount: number | null;
};

export type DirectionsStep = {
  fare?: Fare;
  mode: "WALK" | "TRANSIT" | "DRIVE";
  durationSec: number;
  distanceM: number;
  polyline: string | null;
  instruction: string | null;
  transit: TransitInfo | null;
};

export type DirectionsRoute = {
  source?: "transitous";
  fareEstimate?: Fare;
  mode: DirectionsMode;
  durationSec: number;
  distanceM: number;
  polyline: string | null;
  fare: { currency: string; amount: number } | null;
  departureTime: string | null;
  arrivalTime: string | null;
  steps: DirectionsStep[];
};

type RawStep = {
  travelMode?: string;
  distanceMeters?: number;
  staticDuration?: string;
  polyline?: { encodedPolyline?: string };
  navigationInstruction?: { instructions?: string };
  transitDetails?: {
    headsign?: string;
    stopCount?: number;
    stopDetails?: {
      departureStop?: { name?: string; location?: { latLng?: { latitude?: number; longitude?: number } } };
      arrivalStop?: { name?: string };
      departureTime?: string;
      arrivalTime?: string;
    };
    localizedValues?: { departureTime?: { time?: { text?: string } }; arrivalTime?: { time?: { text?: string } } };
    transitLine?: {
      name?: string;
      nameShort?: string;
      color?: string;
      textColor?: string;
      vehicle?: { type?: string; name?: { text?: string }; iconUri?: string };
    };
  };
};

type RawRoute = {
  duration?: string;
  distanceMeters?: number;
  polyline?: { encodedPolyline?: string };
  travelAdvisory?: { transitFare?: { currencyCode: string; units?: string; nanos?: number } };
  legs?: { steps?: RawStep[] }[];
};

const ROUTES_URL = "https://routes.googleapis.com/directions/v2:computeRoutes";
const FIELDS = [
  "routes.duration",
  "routes.distanceMeters",
  "routes.polyline.encodedPolyline",
  "routes.travelAdvisory.transitFare",
  "routes.legs.steps.travelMode",
  "routes.legs.steps.distanceMeters",
  "routes.legs.steps.staticDuration",
  "routes.legs.steps.polyline.encodedPolyline",
  "routes.legs.steps.navigationInstruction.instructions",
  "routes.legs.steps.transitDetails",
].join(",");

const sec = (d?: string) => (d ? Number(d.replace("s", "")) || 0 : 0);

/** 서버 인스턴스 메모리 캐시 (같은 구간 반복 요청 절약) */
const cache = new Map<string, { at: number; value: DirectionsRoute | null }>();
const inflight = new Map<string, Promise<DirectionsRoute | null>>();
const TTL = 1000 * 60 * 20;

export class UpstreamError extends Error {}
export class TransitousError extends UpstreamError {}

/** 사용자별 호출 예산 (인스턴스 단위, 10분에 구간 150개) */
const budgets = new Map<string, { start: number; used: number }>();
export function takeBudget(userId: string, cost: number) {
  const now = Date.now();
  const b = budgets.get(userId);
  if (!b || now - b.start > 10 * 60e3) {
    if(budgets.size>1000)budgets.forEach((value,id)=>{if(now-value.start>10*60e3)budgets.delete(id);});
    budgets.set(userId, { start: now, used: cost });
    return true;
  }
  if (b.used + cost > 150) return false;
  b.used += cost;
  return true;
}

function cacheKey(from: LatLng, to: LatLng, mode: DirectionsMode, departure?: string) {
  const r = (n: number) => n.toFixed(5);
  const slot = mode === "TRANSIT" && departure ? Math.floor(new Date(departure).getTime() / (15 * 60e3)) : 0;
  return `${FARE_MODEL_VERSION}:${getServerLanguage()}:${r(from.lat)},${r(from.lng)}>${r(to.lat)},${r(to.lng)}:${mode}:${slot}`;
}

export async function computeDirections(from: LatLng, to: LatLng, mode: DirectionsMode, key: string, departure?: string): Promise<DirectionsRoute | null> {
  const requestedTime = departure ?? (mode === "TRANSIT" ? new Date().toISOString() : undefined);
  const ck = cacheKey(from, to, mode, requestedTime) + (departure && mode === "TRANSIT" ? `:${departure}` : "");
  const valid = (route: DirectionsRoute | null) => !route || route.source !== "transitous" || !route.departureTime || !requestedTime || Date.parse(route.departureTime) >= Date.parse(requestedTime);
  const adjusted = (route: DirectionsRoute | null) => route?.source === "transitous" && route.arrivalTime && requestedTime && Number.isFinite(Date.parse(route.arrivalTime)) ? { ...route, durationSec: Math.max(0, Math.round((Date.parse(route.arrivalTime) - Date.parse(requestedTime)) / 1000)) } : route;
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.at < TTL && valid(hit.value)) return adjusted(hit.value);
  // 같은 구간의 동시 요청은 하나의 외부 호출을 공유
  const pending = inflight.get(ck);
  if (pending) {
    const result = await pending;
    if (valid(result)) return adjusted(result);
    return computeDirections(from, to, mode, key, requestedTime);
  }
  const p = requestDirections(from, to, mode, key, requestedTime, ck).finally(() => inflight.delete(ck));
  inflight.set(ck, p);
  return p;
}

async function requestDirections(from: LatLng, to: LatLng, mode: DirectionsMode, key: string, departure: string | undefined, ck: string): Promise<DirectionsRoute | null> {
  const japanRoutePoint = (point: LatLng) => inJapan(point.lat, point.lng) && (currencyAt(point) === "JPY" || (point.lat >= 34 && point.lat <= 34.8 && point.lng >= 129.1 && point.lng <= 129.7)) && !(point.lat >= 41.6 && point.lng < 139);
  if (mode === "TRANSIT" && japanRoutePoint(from) && japanRoutePoint(to)) {
    try {
      const result = await requestTransitous(from, to, departure);
      cache.set(ck, { at: Date.now(), value: result });
      if (cache.size > 500) cache.delete(cache.keys().next().value as string);
      return result;
    } catch (error) {
      throw new TransitousError("Transitous request failed", { cause: error });
    }
  }
  const body: Record<string, unknown> = {
    origin: { location: { latLng: { latitude: from.lat, longitude: from.lng } } },
    destination: { location: { latLng: { latitude: to.lat, longitude: to.lng } } },
    travelMode: mode,
    languageCode: getServerLanguage(),
    units: "METRIC",
    polylineQuality: "HIGH_QUALITY",
  };
  if (mode === "TRANSIT") body.departureTime = departure ?? new Date().toISOString();

  const res = await fetch(ROUTES_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELDS },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  // 외부 API 오류는 '경로 없음'과 구분해 캐시하지 않는다
  if (!res.ok) throw new UpstreamError(`routes ${res.status}`);
  const data = (await res.json()) as { routes?: RawRoute[] };
  const raw = data.routes?.[0];
  if (!raw) {
    cache.set(ck, { at: Date.now(), value: null });
    return null;
  }

  // 같은 수단이 연속되면 하나의 단계로 합친다 (도보 안내가 잘게 쪼개지는 문제)
  const steps: DirectionsStep[] = [];
  for (const s of (raw.legs ?? []).flatMap((l) => l.steps ?? [])) {
    const m = s.travelMode === "TRANSIT" ? "TRANSIT" : s.travelMode === "DRIVE" ? "DRIVE" : "WALK";
    const t = s.transitDetails;
    const step: DirectionsStep = {
      mode: m,
      durationSec: sec(s.staticDuration),
      distanceM: s.distanceMeters ?? 0,
      polyline: s.polyline?.encodedPolyline ?? null,
      instruction: s.navigationInstruction?.instructions ?? null,
      transit: t
        ? {
            line: t.transitLine?.nameShort || t.transitLine?.name || "대중교통",
            lineName: t.transitLine?.name ?? null,
            color: t.transitLine?.color ?? null,
            textColor: t.transitLine?.textColor ?? null,
            vehicle: t.transitLine?.vehicle?.type ?? null,
            vehicleName: t.transitLine?.vehicle?.name?.text ?? null,
            vehicleIcon: t.transitLine?.vehicle?.iconUri ?? null,
            headsign: t.headsign ?? null,
            departureStop: t.stopDetails?.departureStop?.name ?? null,
            departureLocation:
              t.stopDetails?.departureStop?.location?.latLng?.latitude != null && t.stopDetails.departureStop.location.latLng.longitude != null
                ? { lat: t.stopDetails.departureStop.location.latLng.latitude, lng: t.stopDetails.departureStop.location.latLng.longitude }
                : null,
            arrivalStop: t.stopDetails?.arrivalStop?.name ?? null,
            departureTime: t.stopDetails?.departureTime ?? null,
            arrivalTime: t.stopDetails?.arrivalTime ?? null,
            stopCount: t.stopCount ?? null,
          }
        : null,
    };
    const prev = steps[steps.length - 1];
    if (prev && prev.mode === step.mode && step.mode !== "TRANSIT") {
      prev.durationSec += step.durationSec;
      prev.distanceM += step.distanceM;
      prev.polyline = null; // 합친 단계는 전체 경로 폴리라인으로 그린다
      prev.instruction = prev.instruction ?? step.instruction;
    } else {
      steps.push(step);
    }
  }

  const rawFare = raw.travelAdvisory?.transitFare;
  const fare = rawFare && Number(rawFare.units??0)+(rawFare.nanos??0)/1e9>0 ? rawFare : undefined;
  const transitSteps = steps.filter((s) => s.transit);
  // 목적지 도착 = 마지막 하차 시각 + 이후 도보 시간
  const lastTransitIdx = steps.map((s) => Boolean(s.transit)).lastIndexOf(true);
  const lastAlight = transitSteps[transitSteps.length - 1]?.transit?.arrivalTime ?? null;
  const afterSec = lastTransitIdx >= 0 ? steps.slice(lastTransitIdx + 1).reduce((x, s) => x + s.durationSec, 0) : 0;
  const arrival = lastAlight ? new Date(new Date(lastAlight).getTime() + afterSec * 1000).toISOString() : null;
  const currency = fare?.currencyCode ?? currencyAt(to);
  for (const step of steps) step.fare = estimateStepFare(step.mode, step.distanceM, currency, step.transit?.vehicle,{...to,line:step.transit?.lineName});
  const estimate = mode === "DRIVE" ? estimateStepFare("DRIVE",raw.distanceMeters??0,currency,null,to) : sumFares(steps.map(s=>s.fare!),currency);
  const value: DirectionsRoute = {
    fareEstimate: fare ? {amount:Number(fare.units??0)+(fare.nanos??0)/1e9,currency:fare.currencyCode,source:"api"} : estimate,
    mode,
    durationSec: sec(raw.duration),
    distanceM: raw.distanceMeters ?? 0,
    polyline: raw.polyline?.encodedPolyline ?? null,
    fare: fare ? { currency: fare.currencyCode, amount: Number(fare.units ?? 0) + (fare.nanos ?? 0) / 1e9 } : null,
    departureTime: transitSteps[0]?.transit?.departureTime ?? null,
    arrivalTime: arrival,
    steps,
  };
  // 대중교통 요청인데 실제 대중교통 구간이 없으면 의미 없는 결과
  const result = mode === "TRANSIT" && transitSteps.length === 0 ? null : value;
  cache.set(ck, { at: Date.now(), value: result });
  if (cache.size > 500) cache.delete(cache.keys().next().value as string);
  return result;
}

function haversine(a: LatLng, b: LatLng) {
  const R = 6371e3;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** 거리에 따라 도보 → 대중교통 → 자동차 순으로 적절한 수단을 고른다 */
export async function computeAuto(from: LatLng, to: LatLng, key: string, departure?: string) {
  const d = haversine(from, to);
  if (d < 1200) {
    const walk = await computeDirections(from, to, "WALK", key);
    if (walk) return walk;
  }
  // Transitous는 응답이 보장되지 않으므로 실패하면 도보·차량으로 넘어간다
  const transit = await computeDirections(from, to, "TRANSIT", key, departure).catch((error) => {
    if (error instanceof TransitousError) return null;
    throw error;
  });
  if (transit) return transit;
  if (d < 2500) {
    const walk = await computeDirections(from, to, "WALK", key);
    if (walk) return walk;
  }
  return computeDirections(from, to, "DRIVE", key);
}
