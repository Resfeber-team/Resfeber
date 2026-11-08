"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useCallback, useEffect, useRef, useState } from "react";
import { format, formatDistanceToNowStrict } from "date-fns";
import { ko } from "date-fns/locale";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowRight, Door, Loader2, Radar, RefreshCw, Suitcase } from "@/components/icons";
import { boardingTimeline, currentPhaseIndex, effectiveDeparture, parseFlightStatus, STATUS_META, statusOf } from "@/lib/flight";
import { localDate } from "@/lib/datetime";
import { notifyOnce } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type { Flight } from "@/types/db";
export function useNow(interval = 30000) {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const t = setInterval(() => setNow(new Date()), interval);
        return () => clearInterval(t);
    }, [interval]);
    return now;
}
const AUTO_WINDOW_MS = 24 * 60 * 60 * 1000;
const STALE_MS = 15 * 60 * 1000;
/** 같은 항공편을 동시에 두 번 조회하지 않도록 */
const inflight = new Set<string>();
/** 조회 전용 (저장하지 않음): 탑승권 스캔 후 시간표 채우기용 */
export async function fetchFlightStatus(flightNumber: string, date: string, signal?: AbortSignal) {
    const res = await fetch(`/api/flight-status?flight=${encodeURIComponent(flightNumber)}&date=${date}`, { signal });
    const data = (await res.json()) as {
        status?: unknown;
        exact?: boolean;
        error?: string;
    };
    if (!res.ok)
        throw new Error(data.error || "조회하지 못했어요.");
    return { status: parseFlightStatus(data.status), exact: data.exact !== false };
}
export type FlightPatch = Pick<Flight, "status_json" | "status_checked_at">;
/** 출발 24시간 이내 + 마지막 확인 15분 경과일 때만 자동 조회 */
function shouldAutoRefresh(flight: Flight, now = Date.now()) {
    const dep = new Date(flight.departure_time).getTime();
    const untilDep = dep - now;
    if (untilDep > AUTO_WINDOW_MS || untilDep < -3 * 60 * 60 * 1000)
        return false;
    const checked = flight.status_checked_at ? new Date(flight.status_checked_at).getTime() : 0;
    return now - checked > STALE_MS;
}
/**
 * 운항 상태 조회·저장. 조회 결과는 flights.status_json 에 저장해서
 * 다른 멤버는 API 호출 없이 실시간 구독으로 받아 본다.
 */
export function useFlightStatus(flight: Flight, onPatch?: (patch: FlightPatch) => void, auto = true) {
    const [loading, setLoading] = useState(false);
    const flightRef = useRef(flight);
    flightRef.current = flight;
    const patchRef = useRef(onPatch);
    patchRef.current = onPatch;
    const refresh = useCallback(async (silent = false) => {
        const f = flightRef.current;
        if (inflight.has(f.id))
            return;
        if (typeof navigator !== "undefined" && !navigator.onLine) {
            if (!silent)
                toast.error("오프라인이에요. 마지막으로 확인한 정보를 보여드릴게요.");
            return;
        }
        inflight.add(f.id);
        setLoading(true);
        // 요청 시점의 항공편 식별자. 응답이 올 때 바뀌었으면 버린다.
        const sent = { id: f.id, number: f.flight_number, dep: new Date(f.departure_time).getTime() };
        try {
            // 서버가 조회 후 직접 저장한다 (클라이언트는 JSON 을 보내지 않음)
            const res = await fetch(`/api/flight-status?fid=${f.id}&date=${localDate(f.departure_time)}`);
            const data = (await res.json()) as {
                error?: string;
                saved?: boolean;
                found?: boolean;
                flight_number?: string;
                departure_time?: string;
                status_json?: unknown;
                status_checked_at?: string;
            };
            if (!res.ok)
                throw new Error(data.error || "조회하지 못했어요.");
            const cur = flightRef.current;
            const sameFlight = cur.id === sent.id &&
                cur.flight_number === sent.number &&
                new Date(cur.departure_time).getTime() === sent.dep &&
                data.flight_number === sent.number &&
                new Date(data.departure_time ?? 0).getTime() === sent.dep;
            if (!sameFlight || !data.saved)
                return;
            patchRef.current?.({ status_json: parseFlightStatus(data.status_json), status_checked_at: data.status_checked_at ?? new Date().toISOString() });
            if (!silent && !data.found)
                toast("아직 운항 정보가 없어요. 출발 하루 전부터 다시 확인해 주세요.");
        }
        catch (e) {
            if (!silent)
                toast.error(e instanceof Error && e.message ? e.message : "조회하지 못했어요.");
        }
        finally {
            inflight.delete(f.id);
            setLoading(false);
        }
    }, []);
    // 화면을 열었을 때 한 번만 자동 확인 (캐시 → 최신 데이터로 바뀔 시간을 잠깐 기다린다)
    useEffect(() => {
        if (!auto)
            return;
        const t = setTimeout(() => {
            if (shouldAutoRefresh(flightRef.current))
                refresh(true);
        }, 1500);
        return () => clearTimeout(t);
    }, [auto, refresh, flight.id]);
    return { loading, refresh };
}
/** 저장된 게이트가 바뀌면 (내가 조회했든 친구가 조회했든) 알려준다 */
export function useGateChangeAlert(flight: Flight, tripId: string) {
    const gate = statusOf(flight)?.departure.gate ?? null;
    useEffect(() => {
        if (!gate)
            return;
        const key = `rf:gate-seen:${flight.id}`;
        let seen: string | null = null;
        try {
            seen = localStorage.getItem(key);
            localStorage.setItem(key, gate);
        }
        catch {
            return;
        }
        if (seen && seen !== gate) {
            toast.warning(`${flight.flight_number} 게이트가 ${seen} → ${gate}(으)로 바뀌었어요`, { duration: 8000 });
            notifyOnce(`gate:${flight.id}:${gate}`, "게이트가 변경됐어요", `${flight.flight_number} 게이트 ${seen} → ${gate}`, `/trips/${tripId}/more/flights`).catch(() => undefined);
        }
    }, [gate, flight.id, flight.flight_number, tripId]);
}
const TONE: Record<string, string> = {
    info: "bg-secondary/10 text-secondary",
    good: "bg-success/10 text-success",
    bad: "bg-danger/10 text-danger",
    warn: "bg-warning/15 text-warning",
};
export function StatusPill({ status, delay }: {
    status: string;
    delay?: number | null;
}) {
    const translateUI = useTranslation();
    const meta = STATUS_META[status] ?? { label: status, tone: "info" };
    const late = (delay ?? 0) > 0 && status === "scheduled";
    return (<span className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold", late ? TONE.warn : TONE[meta.tone])}>
      <span className="relative flex h-2 w-2">
        {translateUI((status === "active" || late) && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-60"/>)}
        <span className="relative inline-flex h-2 w-2 rounded-full bg-current"/>
      </span>
      {translateUI(late ? "지연" : meta.label)}
    </span>);
}
function TimeCompare({ label, scheduled, estimated }: {
    label: string;
    scheduled: Date;
    estimated: Date | null;
}) {
    const translateUI = useTranslation();
    const changed = estimated && Math.abs(estimated.getTime() - scheduled.getTime()) >= 60000;
    return (<div className="flex-1 rounded-2xl bg-fill px-3.5 py-3">
      <p className="text-2xs font-semibold text-ink-muted">{translateUI(label)}</p>
      <div className="mt-0.5 flex items-baseline gap-1.5">
        <span className={cn("tabular text-lg font-extrabold tracking-tight", changed && "text-warning")}>{translateUI(format(changed ? estimated : scheduled, "HH:mm"))}</span>
        {translateUI(changed && <span className="tabular text-xs font-semibold text-ink-subtle line-through">{translateUI(format(scheduled, "HH:mm"))}</span>)}
      </div>
    </div>);
}
export function BoardingTimeline({ departure, now }: {
    departure: Date;
    now: Date;
}) {
    const translateUI = useTranslation();
    const phases = boardingTimeline(departure);
    const idx = currentPhaseIndex(phases, now);
    const next = phases[idx + 1];
    const pct = idx < 0 ? 0 : (idx / (phases.length - 1)) * 100;
    return (<div className="rounded-2xl bg-fill px-3.5 pb-3 pt-3.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold">{translateUI("탑승 타임라인")}</span>
        {translateUI(next ? (<span className="font-semibold text-primary">
            {translateUI(next.label)}{translateUI("까지 ")}{translateUI(formatDistanceToNowStrict(next.at, { locale: ko }))}
          </span>) : (<span className="font-semibold text-ink-muted">{translateUI("출발했어요")}</span>))}
      </div>
      <div className="relative mt-4 px-7">
        <div className="absolute inset-x-7 top-[7px] h-0.5 overflow-hidden rounded-full bg-ink/10">
          <motion.div className="h-full rounded-full bg-primary" initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }}/>
        </div>
        <ol className="relative flex justify-between">
          {translateUI(phases.map((p, i) => {
            const done = i < idx;
            const current = i === idx;
            return (<li key={p.key} className="flex w-0 flex-col items-center">
                <span className={cn("relative flex h-4 w-4 items-center justify-center rounded-full ring-4 ring-fill", done ? "bg-primary" : current ? "bg-primary" : "bg-white shadow-[inset_0_0_0_2px_rgba(15,18,34,0.15)]")}>
                  {translateUI(current && <span className="absolute inset-0 animate-pulse-ring rounded-full bg-primary"/>)}
                </span>
                <span className={cn("mt-2 whitespace-nowrap text-2xs font-bold", current ? "text-primary" : done ? "text-ink" : "text-ink-muted")}>{translateUI(p.label)}</span>
                <span className="tabular whitespace-nowrap text-2xs text-ink-subtle">{translateUI(format(p.at, "HH:mm"))}</span>
              </li>);
        }))}
        </ol>
      </div>
    </div>);
}
/** 게이트 변경 강조 배너 */
export function GateChangeBanner({ from, to }: {
    from: string;
    to: string;
}) {
    const translateUI = useTranslation();
    return (<motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-warning to-accent px-4 py-3 text-white shadow-[0_10px_24px_-12px_rgba(247,144,9,0.8)]">
      <Door className="h-6 w-6 shrink-0" weight="fill"/>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-white/85">{translateUI("게이트가 변경됐어요")}</p>
        <p className="tabular flex items-center gap-2 text-xl font-extrabold tracking-tight">
          <span className="text-white/70 line-through decoration-2">{translateUI(from)}</span>
          <ArrowRight className="h-5 w-5" weight="bold"/>
          <span>{translateUI(to)}</span>
        </p>
      </div>
    </motion.div>);
}
export function FlightStatusPanel({ flight, tripId, onPatch }: {
    flight: Flight;
    tripId: string;
    onPatch?: (patch: FlightPatch) => void;
}) {
    const translateUI = useTranslation();
    const now = useNow();
    const { loading, refresh } = useFlightStatus(flight, onPatch);
    useGateChangeAlert(flight, tripId);
    const s = statusOf(flight);
    const scheduledDep = new Date(flight.departure_time);
    const dep = effectiveDeparture(flight);
    const untilDep = scheduledDep.getTime() - now.getTime();
    const showTimeline = untilDep < AUTO_WINDOW_MS && untilDep > -2 * 60 * 60 * 1000;
    const delay = s?.departure.delay ?? 0;
    return (<div className="flex flex-col gap-2.5">
      <div className="flex min-h-[44px] items-center gap-2">
        {translateUI(s ? <StatusPill status={s.status} delay={delay}/> : <span className="text-sm font-bold">{translateUI("운항 상태")}</span>)}
        {translateUI(delay > 0 && <span className="text-xs font-bold text-warning">{translateUI(delay)}{translateUI("분 지연")}</span>)}
        <span className="ml-auto text-2xs text-ink-subtle">
          {translateUI(flight.status_checked_at ? `${formatDistanceToNowStrict(new Date(flight.status_checked_at), { locale: ko })} 전 확인` : "출발 24시간 전부터 자동 확인")}
        </span>
        <button type="button" onClick={() => refresh(false)} disabled={loading} aria-label={translateUI("운항 상태 새로고침")} className="press -mr-1.5 flex h-11 w-11 items-center justify-center rounded-full text-primary active:bg-primary/10 disabled:opacity-50">
          {translateUI(loading ? <Loader2 className="h-5 w-5 animate-spin"/> : s ? <RefreshCw className="h-5 w-5" weight="bold"/> : <Radar className="h-5 w-5" weight="bold"/>)}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {translateUI(s?.prev_gate && s.departure.gate && s.prev_gate !== s.departure.gate && <GateChangeBanner from={s.prev_gate} to={s.departure.gate}/>)}
      </AnimatePresence>

      {translateUI(s && (<div className="flex gap-2">
          <TimeCompare label={translateUI("출발")} scheduled={scheduledDep} estimated={s.departure.actual || s.departure.estimated ? dep : null}/>
          <TimeCompare label={translateUI("도착")} scheduled={new Date(flight.arrival_time)} estimated={s.arrival.actual || s.arrival.estimated ? new Date((s.arrival.actual || s.arrival.estimated) as string) : null}/>
          {translateUI(s.arrival.baggage && (<div className="rounded-2xl bg-fill px-3.5 py-3">
              <p className="flex items-center gap-1 text-2xs font-semibold text-ink-muted">
                <Suitcase className="h-3 w-3"/>{translateUI("수하물")}</p>
              <p className="tabular mt-0.5 text-lg font-extrabold">{translateUI(s.arrival.baggage)}</p>
            </div>))}
        </div>))}

      {translateUI(showTimeline && <BoardingTimeline departure={dep} now={now}/>)}
    </div>);
}
