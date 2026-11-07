import type { BarcodeFormat, Flight, FlightStatus, StoredFlightStatus } from "@/types/db";
import type { Cabin } from "@/lib/bcbp";

/** 자주 타는 항공사: 한글 이름 + 탑승권 헤더 그라데이션 */
const AIRLINES: Record<string, { name: string; from: string; to: string }> = {
  KE: { name: "대한항공", from: "#1E5AA8", to: "#5FB4E5" },
  OZ: { name: "아시아나항공", from: "#5B4A42", to: "#C8102E" },
  "7C": { name: "제주항공", from: "#FF5000", to: "#FF9A3D" },
  LJ: { name: "진에어", from: "#0E2A47", to: "#7AC143" },
  TW: { name: "티웨이항공", from: "#D2232A", to: "#F47B7F" },
  BX: { name: "에어부산", from: "#003F8A", to: "#2BA6DE" },
  RS: { name: "에어서울", from: "#00A99D", to: "#7DD3C0" },
  ZE: { name: "이스타항공", from: "#C8102E", to: "#F26A4B" },
  YP: { name: "에어프레미아", from: "#0F1C3F", to: "#4B6CB7" },
  "4V": { name: "플라이강원", from: "#0A3D91", to: "#41B6E6" },
  NH: { name: "ANA", from: "#13448F", to: "#3F8FD2" },
  JL: { name: "JAL", from: "#B5121B", to: "#E8474F" },
  MM: { name: "피치항공", from: "#B5267E", to: "#F07BB5" },
  GK: { name: "젯스타 재팬", from: "#1F2A44", to: "#FF6E1F" },
  CI: { name: "중화항공", from: "#1E3C72", to: "#E2709A" },
  BR: { name: "에바항공", from: "#00543C", to: "#4BA27A" },
  CX: { name: "캐세이퍼시픽", from: "#005D63", to: "#3EA39E" },
  SQ: { name: "싱가포르항공", from: "#1D2F6F", to: "#F2A900" },
  TG: { name: "타이항공", from: "#4B1E6D", to: "#C2185B" },
  VN: { name: "베트남항공", from: "#005A70", to: "#D4A74A" },
  VJ: { name: "비엣젯항공", from: "#C8102E", to: "#FFD200" },
  PR: { name: "필리핀항공", from: "#0032A0", to: "#E4002B" },
  "5J": { name: "세부퍼시픽", from: "#0F4C81", to: "#FFC20E" },
  MU: { name: "중국동방항공", from: "#13264B", to: "#C8102E" },
  CA: { name: "중국국제항공", from: "#9E1B32", to: "#E85D5D" },
  DL: { name: "델타항공", from: "#0B1F4A", to: "#C01933" },
  UA: { name: "유나이티드항공", from: "#002244", to: "#1D6FD8" },
  AA: { name: "아메리칸항공", from: "#36495A", to: "#0078D2" },
  AF: { name: "에어프랑스", from: "#002157", to: "#E30613" },
  LH: { name: "루프트한자", from: "#05164D", to: "#F9B000" },
  BA: { name: "영국항공", from: "#075AAA", to: "#EB2226" },
  EK: { name: "에미레이트항공", from: "#9E1B1E", to: "#D9A441" },
  QR: { name: "카타르항공", from: "#5C0632", to: "#A3195B" },
  TK: { name: "터키항공", from: "#C8102E", to: "#F05A5A" },
};

const AIRPORTS: Record<string, string> = {
  ICN: "인천",
  GMP: "김포",
  PUS: "부산",
  CJU: "제주",
  TAE: "대구",
  CJJ: "청주",
  NRT: "도쿄 나리타",
  HND: "도쿄 하네다",
  KIX: "오사카 간사이",
  ITM: "오사카 이타미",
  NGO: "나고야",
  FUK: "후쿠오카",
  CTS: "삿포로",
  OKA: "오키나와",
  KOJ: "가고시마",
  KMQ: "고마쓰",
  TPE: "타이베이",
  TSA: "타이베이 쑹산",
  KHH: "가오슝",
  HKG: "홍콩",
  MFM: "마카오",
  PVG: "상하이 푸둥",
  SHA: "상하이 훙차오",
  PEK: "베이징",
  PKX: "베이징 다싱",
  TAO: "칭다오",
  BKK: "방콕",
  DMK: "방콕 돈므앙",
  HKT: "푸껫",
  CNX: "치앙마이",
  DAD: "다낭",
  SGN: "호찌민",
  HAN: "하노이",
  CXR: "나트랑",
  PQC: "푸꾸옥",
  CEB: "세부",
  MNL: "마닐라",
  SIN: "싱가포르",
  KUL: "쿠알라룸푸르",
  BKI: "코타키나발루",
  DPS: "발리",
  GUM: "괌",
  SPN: "사이판",
  HNL: "호놀룰루",
  LAX: "로스앤젤레스",
  SFO: "샌프란시스코",
  JFK: "뉴욕",
  SEA: "시애틀",
  YVR: "밴쿠버",
  CDG: "파리",
  LHR: "런던",
  FRA: "프랑크푸르트",
  FCO: "로마",
  BCN: "바르셀로나",
  IST: "이스탄불",
  DXB: "두바이",
  SYD: "시드니",
};

export function airlineCode(flightNumber: string) {
  return flightNumber.replace(/\s+/g, "").toUpperCase().slice(0, 2);
}

export function airlineInfo(flightNumber: string) {
  return AIRLINES[airlineCode(flightNumber)] ?? null;
}

export function airlineName(flight: Pick<Flight, "airline" | "flight_number">) {
  return flight.airline || airlineInfo(flight.flight_number)?.name || null;
}

export function airportName(iata: string, fallback?: string | null) {
  return AIRPORTS[iata.toUpperCase()] ?? fallback ?? null;
}

export const CABIN_LABEL: Record<Cabin, string> = {
  economy: "이코노미",
  premium: "프리미엄",
  business: "비즈니스",
  first: "퍼스트",
};

export function cabinLabel(cabin: string | null | undefined) {
  if (!cabin) return null;
  return CABIN_LABEL[cabin as Cabin] ?? cabin;
}

export const STATUS_META: Record<string, { label: string; tone: "info" | "good" | "bad" | "warn" }> = {
  scheduled: { label: "정시 예정", tone: "info" },
  active: { label: "운항 중", tone: "good" },
  landed: { label: "도착 완료", tone: "good" },
  cancelled: { label: "결항", tone: "bad" },
  incident: { label: "이상 발생", tone: "bad" },
  diverted: { label: "회항", tone: "warn" },
};

/** zxing 형식 이름 → 저장용 심볼로지 */
export function normalizeBarcodeFormat(format: string): BarcodeFormat | null {
  const f = format.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (f.includes("pdf417")) return "pdf417";
  if (f.includes("aztec")) return "aztec";
  if (f.includes("qr")) return "qrcode";
  if (f.includes("datamatrix")) return "datamatrix";
  return null;
}

/** bwip-js 심볼로지 ID */
export const BWIP_ID: Record<BarcodeFormat, string> = {
  pdf417: "pdf417",
  aztec: "azteccode",
  qrcode: "qrcode",
  datamatrix: "datamatrix",
};

/** 운항 상태를 반영한 실제(예상) 출발 시각 */
export function effectiveDeparture(flight: Flight) {
  const s = flight.status_json;
  const iso = s?.departure.actual || s?.departure.estimated;
  const base = new Date(flight.departure_time);
  if (iso) {
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const delay = s?.departure.delay ?? 0;
  return delay > 0 ? new Date(base.getTime() + delay * 60000) : base;
}

export type BoardingPhase = { key: string; label: string; offset: number; at: Date };

/** 출발 기준 탑승 타임라인 */
export function boardingTimeline(departure: Date): BoardingPhase[] {
  return [
    { key: "checkin", label: "체크인 마감", offset: -60 },
    { key: "boarding", label: "탑승 시작", offset: -40 },
    { key: "gateclose", label: "탑승 마감", offset: -15 },
    { key: "depart", label: "출발", offset: 0 },
  ].map((p) => ({ ...p, at: new Date(departure.getTime() + p.offset * 60000) }));
}

/** 지금 지난 마지막 단계의 인덱스 (아직 아무것도 안 지났으면 -1) */
export function currentPhaseIndex(phases: BoardingPhase[], now: Date) {
  let idx = -1;
  phases.forEach((p, i) => {
    if (p.at.getTime() <= now.getTime()) idx = i;
  });
  return idx;
}

/** 새 상태를 저장할 때 이전 게이트와 비교해 변경 이력을 붙인다 */
export function mergeGateHistory(prev: StoredFlightStatus | null | undefined, next: FlightStatus): StoredFlightStatus {
  const oldGate = prev?.departure.gate ?? null;
  const newGate = next.departure.gate ?? null;
  if (oldGate && newGate && oldGate !== newGate) {
    return { ...next, prev_gate: oldGate, gate_changed_at: new Date().toISOString() };
  }
  return { ...next, prev_gate: prev?.prev_gate ?? null, gate_changed_at: prev?.gate_changed_at ?? null };
}

// ---------- 캘린더(.ics) ----------

function icsDate(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsEscape(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

/** RFC 5545: 한 줄 75바이트 이하로 접기 */
function fold(line: string) {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of Array.from(line)) {
    const n = enc.encode(ch).length;
    if (bytes + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export function flightToIcs(flight: Flight) {
  const s = flight.status_json;
  const from = flight.departure_airport;
  const to = flight.arrival_airport;
  const lines = [
    `${airlineName(flight) ?? ""} ${flight.flight_number}`.trim(),
    `${airportName(from) ?? from} (${from}) → ${airportName(to) ?? to} (${to})`,
    flight.booking_ref && `예약번호: ${flight.booking_ref}`,
    flight.seat && `좌석: ${flight.seat}${flight.cabin ? ` · ${cabinLabel(flight.cabin)}` : ""}`,
    (s?.departure.terminal || s?.departure.gate) && `터미널 ${s?.departure.terminal ?? "-"} · 게이트 ${s?.departure.gate ?? "-"}`,
    "탑승 시작은 보통 출발 40분 전이에요.",
  ].filter(Boolean) as string[];

  const dep = new Date(flight.departure_time);
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Resfeber//Flight//KO",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:flight-${flight.id}@resfeber`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(dep)}`,
    `DTEND:${icsDate(new Date(flight.arrival_time))}`,
    fold(`SUMMARY:${icsEscape(`${flight.flight_number} ${from} → ${to}`)}`),
    fold(`LOCATION:${icsEscape(`${airportName(from) ?? from} 공항 (${from})`)}`),
    fold(`DESCRIPTION:${icsEscape(lines.join("\n"))}`),
    "BEGIN:VALARM",
    "TRIGGER:-PT3H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsEscape(`${flight.flight_number} 출발 3시간 전이에요`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return body.join("\r\n");
}

export async function shareOrDownloadIcs(flight: Flight) {
  const name = `${flight.flight_number}-${flight.departure_time.slice(0, 10)}.ics`;
  const file = new File([flightToIcs(flight)], name, { type: "text/calendar" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] }) && /iphone|ipad|android/i.test(navigator.userAgent)) {
    try {
      await nav.share({ files: [file], title: `${flight.flight_number} 항공편` });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
