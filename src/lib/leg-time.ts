import { utcToZonedWall, zonedWallToUtc } from "@/lib/flight";

type Box = [south: number, north: number, west: number, east: number, zone: string];

// 여행지로 많이 가는 곳만 대략적인 영역으로 시간대를 정한다 (나머지는 경도로 추정)
const BOXES: Box[] = [
  [33, 38.7, 124.5, 129.6, "Asia/Seoul"],
  [24, 46, 122.9, 146, "Asia/Tokyo"],
  [21.8, 25.4, 119.3, 122.1, "Asia/Taipei"],
  [22.1, 22.6, 113.8, 114.5, "Asia/Hong_Kong"],
  [18, 54, 73, 135, "Asia/Shanghai"],
  [5, 21, 97, 106, "Asia/Bangkok"],
  [8, 23.5, 102, 110, "Asia/Ho_Chi_Minh"],
  [1.1, 1.5, 103.6, 104.1, "Asia/Singapore"],
  [0.8, 7.5, 99.5, 119.5, "Asia/Kuala_Lumpur"],
  [4.5, 21.5, 116, 127, "Asia/Manila"],
  [-9, -8, 114.4, 115.8, "Asia/Makassar"],
  [18.5, 22.5, -160.5, -154.5, "Pacific/Honolulu"],
  [13.2, 13.7, 144.6, 145, "Pacific/Guam"],
];

export function timeZoneAt(lat: number, lng: number): string {
  const box = BOXES.find(([s, n, w, e]) => lat >= s && lat <= n && lng >= w && lng <= e);
  if (box) return box[4];
  const hours = Math.max(-12, Math.min(14, Math.round(lng / 15)));
  // Etc/GMT 표기는 부호가 반대 (UTC+9 → Etc/GMT-9)
  return hours === 0 ? "UTC" : `Etc/GMT${hours > 0 ? "-" : "+"}${Math.abs(hours)}`;
}

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/**
 * 일정 구간의 출발 시각(UTC ISO).
 * - 시각: 출발 장소 일정 시각 → 없으면 다음 장소 1시간 전 → 없으면 오전 10시
 * - 날짜: 일정 날짜가 2주 안이면 그 날, 아니면 요일이 같은 가장 가까운 날 (먼 날짜는 시간표 데이터가 없을 수 있다)
 */
export function legDeparture(
  point: { lat: number; lng: number },
  date: string,
  fromTime: string | null,
  toTime: string | null,
  now = Date.now(),
): string | undefined {
  const m = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return undefined;
  let time = fromTime?.slice(0, 5);
  if (!time && toTime) {
    const [h, mi] = toTime.slice(0, 5).split(":").map(Number);
    time = `${pad(Math.max(0, h - 1))}:${pad(mi || 0)}`;
  }
  if (!time || !/^\d{2}:\d{2}$/.test(time)) time = "10:00";
  const zone = timeZoneAt(point.lat, point.lng);
  const at = (day: string) => zonedWallToUtc(`${day}T${time}`, zone)?.getTime() ?? NaN;
  const exact = at(date);
  if (exact > now && exact - now < 14 * 864e5) return new Date(exact).toISOString();
  const today = utcToZonedWall(new Date(now).toISOString(), zone)?.slice(0, 10);
  if (!today) return undefined;
  const weekday = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay();
  const base = new Date(`${today}T00:00:00Z`);
  for (let i = 0; i < 8; i++) {
    const day = new Date(base.getTime() + i * 864e5);
    if (day.getUTCDay() !== weekday) continue;
    const t = at(ymd(day));
    if (t > now) return new Date(t).toISOString();
  }
  return new Date(at(ymd(new Date(base.getTime() + 7 * 864e5)))).toISOString();
}
