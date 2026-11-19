import "server-only";
import { decodePolyline, encodePolyline, distanceM as pointDistance, type LatLng } from "@/lib/geo";
import { currencyAt, estimateStepFare, sumFares } from "@/lib/transport-fares";
import type { DirectionsRoute, DirectionsStep } from "@/lib/server/directions";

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
    const short = leg.routeShortName?.trim();
    const line = short && !/^\d+$/.test(short) ? short : leg.agencyName || leg.routeLongName || "대중교통";
    const type = transit ? vehicle(leg.mode ?? "") : null;
    const distanceM = leg.distance ?? (points.length > 1 ? Math.round(points.slice(1).reduce((sum, point, i) => sum + pointDistance(points[i], point), 0)) : !transit && leg.from?.lat != null && leg.from.lon != null && leg.to?.lat != null && leg.to.lon != null ? Math.round(pointDistance({ lat: leg.from.lat, lng: leg.from.lon }, { lat: leg.to.lat, lng: leg.to.lon })) : -1);
    return {
      mode: transit ? "TRANSIT" : "WALK",
      durationSec: leg.duration ?? 0,
      distanceM: Math.max(0, distanceM),
      polyline: points.length ? encodePolyline(points) : null,
      instruction: null,
      transit: transit ? {
        line, lineName: leg.routeLongName || leg.agencyName || null,
        color: color(leg.routeColor), textColor: color(leg.routeTextColor), vehicle: type,
        vehicleName: leg.agencyName ?? null, vehicleIcon: null, headsign: leg.headsign ?? null,
        departureStop: leg.from?.name ?? null,
        departureLocation: leg.from?.lat != null && leg.from.lon != null ? { lat: leg.from.lat, lng: leg.from.lon } : null,
        arrivalStop: leg.to?.name ?? null, departureTime: leg.startTime ?? null, arrivalTime: leg.endTime ?? null,
        stopCount: leg.intermediateStops ? leg.intermediateStops.length + 1 : null,
      } : null,
      fare: estimateStepFare(transit ? "TRANSIT" : "WALK", distanceM, currency, type, { ...destination, line: leg.routeLongName || leg.agencyName }),
    };
  });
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
    headers: { "User-Agent": "Resfeber/0.1.0 (+https://github.com/b0e2/Resfeber)" },
    cache: "no-store", signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Transitous ${response.status}`);
  const data = await response.json() as { itineraries?: Itinerary[] };
  if (!Array.isArray(data.itineraries)) throw new Error("Invalid Transitous response");
  const itinerary = data.itineraries[0];
  if (itinerary?.startTime && Date.parse(itinerary.startTime) < Date.parse(requestedTime)) throw new Error("Transitous itinerary starts before requested time");
  return itinerary ? mapTransitousRoute(itinerary, to, requestedTime) : null;
}
