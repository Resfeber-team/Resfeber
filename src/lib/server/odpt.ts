import "server-only";
import holidayJp from "@holiday-jp/holiday_jp";

/**
 * 일본 공공교통 오픈데이터(ODPT) 실시간 정보
 * - ODPT_CONSUMER_KEY: 서버 전용 공개 API 키 (도쿄메트로·도에이 지하철/버스 등)
 */
const BASE = "https://api.odpt.org/api/v4";

type Multi = { ja?: string; en?: string; ko?: string } | null | undefined;

export type OdptStation = {
  id: string;
  title: Multi;
  railway: string;
  operator: string;
  lat: number;
  lng: number;
  code: string | null;
};

export type LiveDeparture = {
  time: string; // HH:mm (현지)
  minutes: number; // 지금부터 몇 분 후
  destination: string | null;
  trainType: string | null;
  direction: string | null;
  delayMin: number;
};

export type LiveRail = {
  kind: "rail";
  station: { id: string; title: string; titleEn: string | null };
  railway: { id: string; title: string; color: string | null; code: string | null };
  /** null: 운행 정보가 제공되지 않음 */
  status: { normal: boolean | null; text: string | null; textEn: string | null; updatedAt: string | null };
  departures: LiveDeparture[];
  approaching: number;
};

export type LiveBus = {
  kind: "bus";
  stop: { id: string; title: string };
  departures: LiveDeparture[];
  approaching: { route: string | null; fromStop: string | null }[];
};

export function isOdptConfigured() {
  return Boolean(process.env.ODPT_CONSUMER_KEY);
}

/* ---------- 공통 요청 + 캐시 ---------- */

const cache = new Map<string, { at: number; value: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

async function odpt<T>(path: string, params: Record<string, string>, ttlMs: number): Promise<T> {
  const key = process.env.ODPT_CONSUMER_KEY;
  if (!key) throw new Error("ODPT 키가 없어요.");
  const qs = new URLSearchParams({ ...params, "acl:consumerKey": key });
  const url = `${BASE}/${path}?${qs.toString()}`;
  const ck = `${path}?${new URLSearchParams(params).toString()}`;
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const pending = inflight.get(ck);
  if (pending) return pending as Promise<T>;
  const p = fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) })
    .then(async (res) => {
      if (!res.ok) throw new Error(`odpt ${res.status}`);
      const data = (await res.json()) as T;
      cache.set(ck, { at: Date.now(), value: data });
      if (cache.size > 800) cache.delete(cache.keys().next().value as string);
      return data;
    })
    .finally(() => inflight.delete(ck));
  inflight.set(ck, p);
  return p as Promise<T>;
}

export type TitleLang = "ko" | "en" | "ja";
/** 사용자 언어에 맞는 이름 (한국어는 제공되지 않으면 일본어 원문) */
const titleOf = (t: Multi, fallback: string, lang: TitleLang) =>
  (lang === "ja" ? t?.ja ?? t?.en : lang === "ko" ? t?.ko ?? t?.ja ?? t?.en : t?.en ?? t?.ja) ?? fallback;
const lastPart = (id: string | null | undefined) => (id ? id.split(".").pop() ?? id : "");

/* ---------- 현지(일본) 시각 ---------- */

/** 운행일 경계 (새벽 3시 이전은 전날 운행으로 본다) */
const SERVICE_DAY_START = 3 * 60;

/** 현재 운행일과 그 운행일 0시 기준 분 (새벽 1시 = 25:00 = 1500분) */
function serviceClock() {
  const d = new Date(Date.now() + 9 * 3600e3);
  let minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  if (minutes < SERVICE_DAY_START) {
    minutes += 1440;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  const serviceDate = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  return { minutes, serviceDate };
}

/** 시간표 시각을 운행일 기준 분으로 (00:30 → 24:30) */
const departureMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  const v = h * 60 + m;
  return v < SERVICE_DAY_START ? v + 1440 : v;
};

/** 평일 / 토요일 / 일요일·공휴일 캘린더 */
function calendarIds() {
  const { serviceDate } = serviceClock();
  const day = serviceDate.getUTCDay();
  const holiday = holidayJp.isHoliday(new Date(serviceDate.getUTCFullYear(), serviceDate.getUTCMonth(), serviceDate.getUTCDate()));
  if (day === 0 || holiday) return ["odpt.Calendar:Holiday", "odpt.Calendar:SaturdayHoliday", "odpt.Calendar:Sunday"];
  if (day === 6) return ["odpt.Calendar:Saturday", "odpt.Calendar:SaturdayHoliday"];
  return ["odpt.Calendar:Weekday"];
}

/** 캘린더가 여러 개 맞으면 가장 구체적인 것(목록 앞쪽)만 쓴다 */
function pickCalendar<T extends { "odpt:calendar"?: string }>(rows: T[]) {
  const cals = calendarIds();
  for (const c of cals) {
    const hit = rows.filter((r) => r["odpt:calendar"] === c);
    if (hit.length) return hit;
  }
  return rows.filter((r) => !r["odpt:calendar"]);
}

/* ---------- 역 찾기 ---------- */

type RawStation = {
  "owl:sameAs": string;
  "odpt:stationTitle"?: Multi;
  "dc:title"?: string;
  "odpt:railway": string;
  "odpt:operator": string;
  "geo:lat"?: number;
  "geo:long"?: number;
  "odpt:stationCode"?: string;
};

export async function nearbyStations(lat: number, lng: number, radius = 450): Promise<OdptStation[]> {
  const raw = await odpt<RawStation[]>(
    "places/odpt:Station",
    { lat: lat.toFixed(5), lon: lng.toFixed(5), radius: String(radius) },
    24 * 3600e3
  );
  return raw
    .filter((s) => Number.isFinite(s["geo:lat"]) && Number.isFinite(s["geo:long"]))
    .map((s) => ({
      id: s["owl:sameAs"],
      title: s["odpt:stationTitle"] ?? { ja: s["dc:title"] },
      railway: s["odpt:railway"],
      operator: s["odpt:operator"],
      lat: s["geo:lat"]!,
      lng: s["geo:long"]!,
      code: s["odpt:stationCode"] ?? null,
    }));
}

type RawRailway = { "owl:sameAs": string; "odpt:railwayTitle"?: Multi; "dc:title"?: string; "odpt:color"?: string; "odpt:lineCode"?: string };

async function railwayInfo(id: string, lang: TitleLang) {
  const [r] = await odpt<RawRailway[]>("odpt:Railway", { "owl:sameAs": id }, 24 * 3600e3);
  return {
    id,
    title: titleOf(r?.["odpt:railwayTitle"], r?.["dc:title"] ?? lastPart(id), lang),
    titleEn: r?.["odpt:railwayTitle"]?.en ?? null,
    color: r?.["odpt:color"] ?? null,
    code: r?.["odpt:lineCode"] ?? null,
  };
}

/** 노선 이름 힌트(Google 경로의 노선 약칭·이름)와 가장 잘 맞는 역을 고른다 */
async function pickStation(stations: OdptStation[], lat: number, lng: number, hint: string | null | undefined, lang: TitleLang) {
  if (stations.length === 0) return null;
  const dist = (s: OdptStation) => (s.lat - lat) ** 2 + (s.lng - lng) ** 2;
  const byDistance = [...stations].sort((a, b) => dist(a) - dist(b));
  if (!hint) return byDistance[0];
  const h = hint.toLowerCase().replace(/\s|線|line|선/g, "");
  for (const s of byDistance.slice(0, 8)) {
    const r = await railwayInfo(s.railway, lang).catch(() => null);
    const names = [r?.title, r?.titleEn, r?.code, lastPart(s.railway)].filter(Boolean).map((x) => String(x).toLowerCase().replace(/\s|線|line|선/g, ""));
    if (names.some((n) => n && (n.includes(h) || h.includes(n)))) return s;
  }
  return byDistance[0];
}

/* ---------- 철도 실시간 ---------- */

type RawInfo = { "odpt:railway"?: string; "odpt:operator": string; "odpt:trainInformationText"?: Multi; "odpt:trainInformationStatus"?: Multi; "dc:date"?: string };
type RawTimetable = {
  "odpt:railDirection"?: string;
  "odpt:calendar"?: string;
  "odpt:stationTimetableObject"?: { "odpt:departureTime"?: string; "odpt:destinationStation"?: string[]; "odpt:trainType"?: string }[];
};
type RawTrain = { "odpt:railDirection"?: string; "odpt:delay"?: number; "odpt:fromStation"?: string; "odpt:toStation"?: string | null };

async function stationTitle(id: string, lang: TitleLang) {
  const [s] = await odpt<RawStation[]>("odpt:Station", { "owl:sameAs": id }, 24 * 3600e3).catch(() => [] as RawStation[]);
  return titleOf(s?.["odpt:stationTitle"], s?.["dc:title"] ?? lastPart(id), lang);
}

export async function liveRail(lat: number, lng: number, hint: string | null, lang: TitleLang): Promise<LiveRail | null> {
  const stations = await nearbyStations(lat, lng);
  const station = await pickStation(stations, lat, lng, hint, lang);
  if (!station) return null;
  return liveRailForStation(station, lang);
}

/** 주변 역을 노선별로 묶어 가까운 순서로 최대 n개 노선의 실시간 정보 */
export async function liveRailNearby(lat: number, lng: number, lang: TitleLang, n = 3): Promise<LiveRail[]> {
  const stations = await nearbyStations(lat, lng, 700);
  const dist = (s: OdptStation) => (s.lat - lat) ** 2 + (s.lng - lng) ** 2;
  const seen = new Set<string>();
  const picked = [...stations]
    .sort((a, b) => dist(a) - dist(b))
    .filter((s) => (seen.has(s.railway) ? false : (seen.add(s.railway), true)))
    .slice(0, n);
  const results = await Promise.all(picked.map((s) => liveRailForStation(s, lang).catch(() => null)));
  return results.filter((x): x is LiveRail => Boolean(x));
}

async function liveRailForStation(station: OdptStation, lang: TitleLang): Promise<LiveRail> {
  const [railway, info, timetables, trains] = await Promise.all([
    railwayInfo(station.railway, lang),
    odpt<RawInfo[]>("odpt:TrainInformation", { "odpt:operator": station.operator }, 60e3).catch(() => [] as RawInfo[]),
    odpt<RawTimetable[]>("odpt:StationTimetable", { "odpt:station": station.id }, 6 * 3600e3).catch(() => [] as RawTimetable[]),
    odpt<RawTrain[]>("odpt:Train", { "odpt:railway": station.railway }, 30e3).catch(() => [] as RawTrain[]),
  ]);

  // 운행 정보: 노선별 항목이 없으면 사업자 전체 항목 사용
  const line = info.find((i) => i["odpt:railway"] === station.railway) ?? info.find((i) => !i["odpt:railway"]);
  const statusText = line?.["odpt:trainInformationStatus"] ?? null;
  const detail = line?.["odpt:trainInformationText"] ?? null;
  // 상태 문구가 없으면 평상 운행, 정보 자체가 없으면 알 수 없음
  const jaStatus = statusText?.ja ?? statusText?.en ?? "";
  const jaDetail = detail?.ja ?? detail?.en ?? "";
  const normal = !line ? null : !jaStatus || /平常|normal/i.test(jaStatus) || /平常|通常/.test(jaDetail);

  // 방향별 최대 지연
  const delayBy = new Map<string, number>();
  trains.forEach((t) => {
    const dir = t["odpt:railDirection"] ?? "";
    delayBy.set(dir, Math.max(delayBy.get(dir) ?? 0, Math.round((t["odpt:delay"] ?? 0) / 60)));
  });
  const approaching = trains.filter((t) => t["odpt:toStation"] === station.id).length;

  const now = serviceClock().minutes;
  const rows = pickCalendar(timetables)
    .flatMap((t) =>
      (t["odpt:stationTimetableObject"] ?? [])
        .filter((o) => o["odpt:departureTime"])
        .map((o) => {
          return {
            dep: departureMinutes(o["odpt:departureTime"]!),
            time: o["odpt:departureTime"]!,
            destination: o["odpt:destinationStation"]?.[0] ?? null,
            trainType: o["odpt:trainType"] ?? null,
            direction: t["odpt:railDirection"] ?? null,
          };
        })
    )
    .filter((r) => r.dep >= now - 1)
    .sort((a, b) => a.dep - b.dep);

  // 방향마다 최대 3개
  const perDir = new Map<string, number>();
  const picked = rows.filter((r) => {
    const k = r.direction ?? "";
    const n = perDir.get(k) ?? 0;
    if (n >= 3) return false;
    perDir.set(k, n + 1);
    return true;
  });

  const departures: LiveDeparture[] = await Promise.all(
    picked.slice(0, 6).map(async (r) => ({
      time: r.time,
      minutes: Math.max(0, r.dep - now),
      destination: r.destination ? await stationTitle(r.destination, lang) : null,
      trainType: r.trainType ? lastPart(r.trainType) : null,
      direction: r.direction ? lastPart(r.direction) : null,
      delayMin: delayBy.get(r.direction ?? "") ?? 0,
    }))
  );

  return {
    kind: "rail",
    station: { id: station.id, title: titleOf(station.title, lastPart(station.id), lang), titleEn: station.title?.en ?? null },
    railway: { id: railway.id, title: railway.title, color: railway.color, code: railway.code },
    status: { normal, text: titleOf(detail, "", lang) || titleOf(statusText, "", lang) || null, textEn: detail?.en ?? statusText?.en ?? null, updatedAt: line?.["dc:date"] ?? null },
    departures,
    approaching,
  };
}

/* ---------- 버스 실시간 ---------- */

type RawPole = { "owl:sameAs": string; "dc:title"?: string; "odpt:busstopPoleTitle"?: Multi; "geo:lat"?: number; "geo:long"?: number };
type RawPoleTimetable = {
  "odpt:calendar"?: string;
  "odpt:busstopPoleTimetableObject"?: { "odpt:departureTime"?: string; "odpt:destinationSign"?: string; "odpt:busroutePattern"?: string }[];
};
type RawBus = { "odpt:busroutePattern"?: string; "odpt:fromBusstopPole"?: string; "odpt:toBusstopPole"?: string };

export async function liveBus(lat: number, lng: number, lang: TitleLang): Promise<LiveBus | null> {
  const poles = await odpt<RawPole[]>("places/odpt:BusstopPole", { lat: lat.toFixed(5), lon: lng.toFixed(5), radius: "250" }, 24 * 3600e3);
  const sorted = poles
    .filter((p) => p["geo:lat"] != null)
    .sort((a, b) => ((a["geo:lat"]! - lat) ** 2 + (a["geo:long"]! - lng) ** 2) - ((b["geo:lat"]! - lat) ** 2 + (b["geo:long"]! - lng) ** 2));
  const pole = sorted[0];
  if (!pole) return null;
  const [timetables, buses] = await Promise.all([
    odpt<RawPoleTimetable[]>("odpt:BusstopPoleTimetable", { "odpt:busstopPole": pole["owl:sameAs"] }, 6 * 3600e3).catch(() => [] as RawPoleTimetable[]),
    odpt<RawBus[]>("odpt:Bus", { "odpt:toBusstopPole": pole["owl:sameAs"] }, 30e3).catch(() => [] as RawBus[]),
  ]);
  const now = serviceClock().minutes;
  const departures = pickCalendar(timetables)
    .flatMap((t) => t["odpt:busstopPoleTimetableObject"] ?? [])
    .filter((o) => o["odpt:departureTime"] && departureMinutes(o["odpt:departureTime"]) >= now - 1)
    .sort((a, b) => departureMinutes(a["odpt:departureTime"]!) - departureMinutes(b["odpt:departureTime"]!))
    .slice(0, 5)
    .map((o) => ({
      time: o["odpt:departureTime"]!,
      minutes: Math.max(0, departureMinutes(o["odpt:departureTime"]!) - now),
      destination: o["odpt:destinationSign"] ?? null,
      trainType: o["odpt:busroutePattern"] ? lastPart(o["odpt:busroutePattern"]) : null,
      direction: null,
      delayMin: 0,
    }));
  return {
    kind: "bus",
    stop: { id: pole["owl:sameAs"], title: titleOf(pole["odpt:busstopPoleTitle"], pole["dc:title"] ?? lastPart(pole["owl:sameAs"]), lang) },
    departures,
    approaching: buses.map((b) => ({ route: b["odpt:busroutePattern"] ? lastPart(b["odpt:busroutePattern"]) : null, fromStop: b["odpt:fromBusstopPole"] ? lastPart(b["odpt:fromBusstopPole"]) : null })),
  };
}

/** 일본 안(대략적인 범위)인지 */
export function inJapan(lat: number, lng: number) {
  return lat > 24 && lat < 46 && lng > 122 && lng < 146;
}
