import "server-only";
import * as net from "node:net";
import { decodePolyline, encodePolyline, distanceM as pointDistance, type LatLng } from "@/lib/geo";
import { currencyAt, estimateStepFare, sumFares } from "@/lib/transport-fares";
import type { DirectionsRoute, DirectionsStep } from "@/lib/server/directions";

// Transitous 서버(독일)는 서울 리전에서 연결에 300ms 이상 걸려 Node 기본값(250ms)으로는 IPv4/IPv6 시도가 모두 타임아웃된다
net.setDefaultAutoSelectFamilyAttemptTimeout?.(1000);

type Place = { name?: string; lat?: number; lon?: number };
type Leg = {
  mode?: string;
  from?: Place;
  to?: Place;
  duration?: number;
  distance?: number;
  startTime?: string;
  endTime?: string;
  routeShortName?: string;
  routeLongName?: string;
  agencyName?: string;
  routeColor?: string;
  routeTextColor?: string;
  headsign?: string;
  intermediateStops?: unknown[];
  legGeometry?: { points?: string; precision?: number };
};
type Itinerary = { startTime?: string; endTime?: string; duration?: number; legs?: Leg[] };

function vehicle(mode: string): string {
  if (mode === "BUS" || mode === "COACH") return "BUS";
  if (mode === "SUBWAY" || mode === "METRO") return "SUBWAY";
  if (mode === "TRAM") return "TRAM";
  return "COMMUTER_TRAIN";
}

/** 전각 숫자·기호(都０５－１)를 반각(都05-1)으로. 번역 단계에서 숫자가 깨지는 것을 막는다 */
const norm = (v?: string) => v?.normalize("NFKC").trim();

function color(value?: string): string | null {
  const hex = value?.replace(/^#/, "");
  return hex && /^[0-9a-f]{6}$/i.test(hex) ? `#${hex}` : null;
}

export function mapTransitousRoute(itinerary: Itinerary, destination: LatLng, requestedTime?: string): DirectionsRoute | null {
  if (!Array.isArray(itinerary.legs)) throw new Error("Invalid itinerary");
  const currency = currencyAt(destination);
  const path: LatLng[] = [];
  const steps: DirectionsStep[] = itinerary.legs.map((leg) => {
    const transit = leg.mode !== "WALK";
    const points = leg.legGeometry?.points ? decodePolyline(leg.legGeometry.points, leg.legGeometry.precision ?? 6) : [];
    if (points.length) path.push(...points);
    else if (leg.from?.lat != null && leg.from.lon != null && leg.to?.lat != null && leg.to.lon != null)
      path.push({ lat: leg.from.lat, lng: leg.from.lon }, { lat: leg.to.lat, lng: leg.to.lon });
    // "都08(T08)"처럼 괄호 안에 같은 노선의 다른 표기가 붙으면 떼어 낸다
    const short = norm(leg.routeShortName)?.replace(/\s*\([A-Za-z0-9-]+\)$/, "");
    // "東京メトロ半蔵門線 Tokyo Metro Hanzōmon Line"처럼 현지어와 영어가 같이 오면 현지어 부분만 쓴다
    const rawLong = norm(leg.routeLongName);
    const long = rawLong && /[぀-ヿ㐀-鿿]/.test(rawLong) ? rawLong.replace(/\s+[A-Za-z][\x20-\x7E\u00C0-\u024F]*$/, "").trim() || rawLong : rawLong;
    // "JJ", "Z" 같은 노선 기호만으로는 알아보기 어려워 긴 이름(조반선, 한조몬선)을 우선한다
    const line = long && (!short || /^\d+$/.test(short) || /^[A-Za-z]{1,3}$/.test(short)) ? long : short && !/^\d+$/.test(short) ? short : leg.agencyName || "대중교통";
    const type = transit ? vehicle(leg.mode ?? "") : null;
    const distanceM = leg.distance ?? (points.length > 1 ? Math.round(points.slice(1).reduce((sum, point, i) => sum + pointDistance(points[i], point), 0)) : !transit && leg.from?.lat != null && leg.from.lon != null && leg.to?.lat != null && leg.to.lon != null ? Math.round(pointDistance({ lat: leg.from.lat, lng: leg.from.lon }, { lat: leg.to.lat, lng: leg.to.lon })) : -1);
    return {
      mode: transit ? "TRANSIT" : "WALK",
      durationSec: leg.duration ?? 0,
      distanceM: Math.max(0, distanceM),
      polyline: points.length ? encodePolyline(points) : null,
      instruction: null,
      transit: transit ? {
        line, lineName: rawLong || leg.agencyName || null,
        color: color(leg.routeColor), textColor: color(leg.routeTextColor), vehicle: type,
        vehicleName: leg.agencyName ?? null, vehicleIcon: null, headsign: norm(leg.headsign) ?? null,
        departureStop: norm(leg.from?.name) ?? null,
        departureLocation: leg.from?.lat != null && leg.from.lon != null ? { lat: leg.from.lat, lng: leg.from.lon } : null,
        arrivalStop: norm(leg.to?.name) ?? null, departureTime: leg.startTime ?? null, arrivalTime: leg.endTime ?? null,
        stopCount: leg.intermediateStops ? leg.intermediateStops.length + 1 : null,
      } : null,
      fare: estimateStepFare(transit ? "TRANSIT" : "WALK", Math.max(0, distanceM), currency, type, { ...destination, line: leg.routeLongName || leg.agencyName }),
    };
  });
  // 같은 역 안 환승처럼 거리가 0인 도보 구간은 안내에서 뺀다
  for (let i = steps.length - 1; i >= 0; i--) if (steps[i].mode === "WALK" && steps[i].distanceM <= 0) steps.splice(i, 1);
  if (!steps.some((step) => step.mode === "TRANSIT")) return null;
  return {
    source: "transitous", mode: "TRANSIT", durationSec: itinerary.endTime && requestedTime && Number.isFinite(Date.parse(itinerary.endTime)) && Number.isFinite(Date.parse(requestedTime)) ? Math.max(0, Math.round((Date.parse(itinerary.endTime) - Date.parse(requestedTime)) / 1000)) : itinerary.duration ?? steps.reduce((n, step) => n + step.durationSec, 0),
    distanceM: steps.reduce((n, step) => n + step.distanceM, 0), polyline: path.length > 1 ? encodePolyline(path) : null,
    fare: null, fareEstimate: sumFares(steps.map((step) => step.fare!), currency),
    departureTime: itinerary.startTime ?? null, arrivalTime: itinerary.endTime ?? null, steps,
  };
}

export async function requestTransitous(from: LatLng, to: LatLng, departure?: string): Promise<DirectionsRoute | null> {
  const url = new URL("https://api.transitous.org/api/v5/plan");
  const requestedTime = departure ?? new Date().toISOString();
  const searchTime = new Date(Math.ceil(Date.parse(requestedTime) / 60_000) * 60_000).toISOString();
  url.search = new URLSearchParams({ fromPlace: `${from.lat},${from.lng}`, toPlace: `${to.lat},${to.lng}`, time: searchTime, directModes: "" }).toString();
  const response = await fetch(url, {
    headers: { "User-Agent": "Masil/0.1.0 (+https://github.com/masilapp/masil)" },
    cache: "no-store", signal: AbortSignal.timeout(7_000),
  });
  if (!response.ok) throw new Error(`Transitous ${response.status}`);
  const data = await response.json() as { itineraries?: Itinerary[] };
  if (!Array.isArray(data.itineraries)) throw new Error("Invalid Transitous response");
  // 가장 빨리 도착하는 경로를 고르되(심야엔 첫 경로가 훨씬 늦게 도착하기도 한다) 갈아탈 때마다 6분씩 불리하게 본다.
  // 몇 분 빠르다고 세 번 갈아타는 경로보다 한 번에 가는 버스가 여행자에게 낫다.
  const arrival = (it: Itinerary) => (it.endTime && Number.isFinite(Date.parse(it.endTime)) ? Date.parse(it.endTime) : Infinity);
  const transfers = (it: Itinerary) => Math.max(0, (it.legs ?? []).filter((leg) => leg.mode && leg.mode !== "WALK").length - 1);
  const score = (it: Itinerary) => arrival(it) + transfers(it) * 6 * 60_000;
  const itinerary = data.itineraries.reduce<Itinerary | undefined>((best, it) => (!best || score(it) < score(best) ? it : best), undefined);
  if (itinerary?.startTime && Date.parse(itinerary.startTime) < Date.parse(requestedTime)) throw new Error("Transitous itinerary starts before requested time");
  return itinerary ? mapTransitousRoute(itinerary, to, requestedTime) : null;
}
