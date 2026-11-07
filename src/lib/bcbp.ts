/**
 * IATA Resolution 792 (BCBP) 탑승권 바코드 파서.
 * 필수 항목만 해석하고, 조건부 항목은 길이만 계산해 건너뛴다.
 */

export type Cabin = "economy" | "premium" | "business" | "first";

export type BcbpLeg = {
  pnr: string;
  from: string;
  to: string;
  carrier: string;
  /** 숫자 앞의 0을 제거한 편명 숫자부 (예: "705", "12A") */
  flightNumber: string;
  /** 항공사 코드 + 편명 (예: "KE705") */
  flight: string;
  /** 1~366 */
  julianDay: number;
  /** 가장 가까운 연도로 해석한 운항일 (yyyy-MM-dd) */
  date: string | null;
  compartment: string;
  cabin: Cabin | null;
  seat: string | null;
  sequence: string | null;
  passengerStatus: string;
};

export type Bcbp = {
  formatCode: string;
  legCount: number;
  /** "LAST/FIRST" */
  passengerName: string;
  lastName: string;
  firstName: string;
  eTicket: boolean;
  legs: BcbpLeg[];
};

const TITLES = /\s+(MR|MRS|MS|MISS|MSTR|DR|PROF|CHD|INF)$/;

export function compartmentToCabin(code: string): Cabin | null {
  const c = code.toUpperCase();
  if (!c.trim()) return null;
  if ("FAP".includes(c)) return "first";
  if ("JCDIZR".includes(c)) return "business";
  if ("WEO".includes(c)) return "premium";
  return "economy";
}

function stripZeros(s: string) {
  return s.replace(/^0+(?=\d)/, "");
}

function parseSeat(raw: string) {
  const s = raw.trim();
  if (!s || /^0*$/.test(s)) return null;
  // "INF", "GATE" 같은 문자 좌석 표기는 그대로
  return /^\d/.test(s) ? stripZeros(s) : s;
}

/** 연도가 없는 율리우스 일자를 기준일에 가장 가까운 실제 날짜로 변환 */
export function resolveJulianDate(day: number, ref: Date = new Date()): string | null {
  if (!Number.isFinite(day) || day < 1 || day > 366) return null;
  const refY = ref.getFullYear();
  let best: Date | null = null;
  for (const y of [refY - 1, refY, refY + 1]) {
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    if (day === 366 && !leap) continue;
    const d = new Date(y, 0, day);
    if (!best || Math.abs(d.getTime() - ref.getTime()) < Math.abs(best.getTime() - ref.getTime())) best = d;
  }
  if (!best) return null;
  const mm = String(best.getMonth() + 1).padStart(2, "0");
  const dd = String(best.getDate()).padStart(2, "0");
  return `${best.getFullYear()}-${mm}-${dd}`;
}

function hex(s: string) {
  const n = parseInt(s, 16);
  return Number.isFinite(n) ? n : 0;
}

/**
 * BCBP 문자열을 해석한다. 형식이 맞지 않으면 null.
 * @param ref 율리우스 일자를 연도로 풀 때 기준이 되는 날짜 (여행 시작일 등)
 */
export function parseBcbp(input: string, ref: Date = new Date()): Bcbp | null {
  const text = input.replace(/\r?\n/g, "");
  if (text.length < 60) return null;
  const formatCode = text[0];
  if (formatCode !== "M" && formatCode !== "S") return null;
  const legCount = Number(text[1]);
  if (!Number.isInteger(legCount) || legCount < 1 || legCount > 4) return null;

  const rawName = text.slice(2, 22).trim();
  const eTicket = text[22] === "E";
  const name = rawName.replace(TITLES, "").trim();
  const [last = "", first = ""] = name.split("/");

  const legs: BcbpLeg[] = [];
  let pos = 23;
  for (let i = 0; i < legCount; i++) {
    const m = text.slice(pos, pos + 37);
    if (m.length < 37) break;
    const pnr = m.slice(0, 7).trim();
    const from = m.slice(7, 10).trim().toUpperCase();
    const to = m.slice(10, 13).trim().toUpperCase();
    const carrier = m.slice(13, 16).trim().toUpperCase();
    const flightNumber = stripZeros(m.slice(16, 21).trim()).toUpperCase();
    const julianDay = Number(m.slice(21, 24));
    const compartment = m.slice(24, 25);
    const seat = parseSeat(m.slice(25, 29));
    const seqRaw = m.slice(29, 34).trim();
    const passengerStatus = m.slice(34, 35);
    const varSize = hex(m.slice(35, 37));

    if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to) || !/^[A-Z0-9]{2,3}$/.test(carrier)) return null;

    legs.push({
      pnr,
      from,
      to,
      carrier,
      flightNumber,
      flight: `${carrier}${flightNumber}`,
      julianDay,
      date: resolveJulianDate(julianDay, ref),
      compartment,
      cabin: compartmentToCabin(compartment),
      seat,
      sequence: seqRaw && !/^0*$/.test(seqRaw) ? stripZeros(seqRaw) : null,
      passengerStatus,
    });
    pos += 37 + varSize;
  }
  if (legs.length === 0) return null;

  return {
    formatCode,
    legCount,
    passengerName: first ? `${last}/${first}` : last,
    lastName: last,
    firstName: first,
    eTicket,
    legs,
  };
}
