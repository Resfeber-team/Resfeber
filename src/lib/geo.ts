export type LatLng = { lat: number; lng: number };

/** Google 인코딩 폴리라인 디코더 */
export function decodePolyline(encoded: string, precision = 5): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let b: number;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    result = 0;
    shift = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    points.push({ lat: lat / 10 ** precision, lng: lng / 10 ** precision });
  }
  return points;
}

export function encodePolyline(points: LatLng[], precision = 5): string {
  let lastLat = 0, lastLng = 0, result = "";
  const encode = (value: number) => {
    let n = value < 0 ? ~(value << 1) : value << 1;
    while (n >= 0x20) { result += String.fromCharCode((0x20 | (n & 0x1f)) + 63); n >>= 5; }
    result += String.fromCharCode(n + 63);
  };
  for (const point of points) {
    const lat = Math.round(point.lat * 10 ** precision), lng = Math.round(point.lng * 10 ** precision);
    encode(lat - lastLat); encode(lng - lastLng); lastLat = lat; lastLng = lng;
  }
  return result;
}

export function distanceM(a: LatLng, b: LatLng) {
  const R = 6371e3;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** 두 점 사이를 부드러운 곡선으로 잇는 대체 경로 (경로 API 실패 시) */
export function arcPath(a: LatLng, b: LatLng, segments = 32): LatLng[] {
  const mid = { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
  const dx = b.lng - a.lng;
  const dy = b.lat - a.lat;
  const ctrl = { lat: mid.lat + dx * 0.18, lng: mid.lng - dy * 0.18 };
  const out: LatLng[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const u = 1 - t;
    out.push({ lat: u * u * a.lat + 2 * u * t * ctrl.lat + t * t * b.lat, lng: u * u * a.lng + 2 * u * t * ctrl.lng + t * t * b.lng });
  }
  return out;
}

/** 경로의 누적 거리 */
export function cumulative(path: LatLng[]) {
  const acc = [0];
  for (let i = 1; i < path.length; i++) acc.push(acc[i - 1] + distanceM(path[i - 1], path[i]));
  return acc;
}

/** 누적 거리 d 지점의 좌표와 인덱스 */
export function pointAt(path: LatLng[], acc: number[], d: number): { point: LatLng; index: number } {
  if (d <= 0) return { point: path[0], index: 0 };
  const total = acc[acc.length - 1];
  if (d >= total) return { point: path[path.length - 1], index: path.length - 1 };
  let lo = 0;
  let hi = acc.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (acc[mid] <= d) lo = mid;
    else hi = mid;
  }
  const seg = acc[hi] - acc[lo] || 1;
  const t = (d - acc[lo]) / seg;
  return {
    point: { lat: path[lo].lat + (path[hi].lat - path[lo].lat) * t, lng: path[lo].lng + (path[hi].lng - path[lo].lng) * t },
    index: lo,
  };
}

export function formatDistance(m: number) {
  if (m < 1000) return `${Math.round(m)}m`;
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0)}km`;
}

export function formatDuration(sec: number) {
  const min = Math.max(1, Math.round(sec / 60));
  if (min < 60) return `${min}분`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}시간 ${m}분` : `${h}시간`;
}

/** 날짜별 경로 색 (어두운 지도에서 잘 보이는 네온 톤) */
export const DAY_COLORS = ["#4ADE80", "#60A5FA", "#FB923C", "#F472B6", "#A78BFA", "#22D3EE", "#FACC15", "#F87171"];
export const dayColor = (i: number) => DAY_COLORS[((i % DAY_COLORS.length) + DAY_COLORS.length) % DAY_COLORS.length];

/** PC 사이드바가 지도 위에 떠 있을 때 왼쪽에서 가리는 폭(px). 모바일은 0 */
export function mapLeftInset() {
  if (typeof window === "undefined" || !window.matchMedia("(min-width: 1024px)").matches) return 0;
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--side-w")) || 0;
}
