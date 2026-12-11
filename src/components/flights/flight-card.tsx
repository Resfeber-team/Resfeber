"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { differenceInCalendarDays, differenceInMinutes, format } from "date-fns";
import { ko } from "date-fns/locale";
import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { Airplane, CalendarPlus, Expand, Pencil, Scan, Trash2 } from "@/components/icons";
import { BarcodeView } from "@/components/flights/barcode-view";
import { useNow } from "@/components/flights/flight-status";
import { airlineInfo, airlineName, airportName, cabinLabel, effectiveDeparture, estimatedTerminal, statusOf } from "@/lib/flight";
import { cn } from "@/lib/utils";
import type { Flight } from "@/types/db";
const BRAND = { from: "#4F46E5", to: "#38BDF8" };
function durationLabel(dep: Date, arr: Date) {
    const m = differenceInMinutes(arr, dep);
    if (m <= 0)
        return null;
    const h = Math.floor(m / 60);
    return h ? `${h}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`;
}
/** D-day / 남은 시간 / 운항 상태 */
export function FlightCountdown({ flight, className }: {
    flight: Flight;
    className?: string;
}) {
    const translateUI = useTranslation();
    const now = useNow();
    const dep = effectiveDeparture(flight);
    const arr = new Date(flight.arrival_time);
    const mins = differenceInMinutes(dep, now);
    let label: string;
    if (now >= arr)
        label = "도착";
    else if (mins <= 0)
        label = "운항 중";
    else if (mins < 60)
        label = `${mins}분 후 출발`;
    else if (mins < 24 * 60)
        label = `${Math.floor(mins / 60)}시간 ${mins % 60}분 후`;
    else {
        const d = differenceInCalendarDays(dep, now);
        label = d === 0 ? "D-DAY" : `D-${d}`;
    }
    return (<span className={cn("tabular inline-flex h-8 items-center rounded-full bg-white/20 px-3 text-[13px] font-extrabold tracking-tight ring-1 ring-white/25 backdrop-blur", className)}>
      {translateUI(label)}
    </span>);
}
/** 출발 → 도착 사이를 비행기가 포물선으로 지나가는 경로 */
const PATH_H = 32;
/** 경로 위 t(0~1) 지점의 높이(px). SVG 의 M0 26 Q50 -14 100 26 곡선과 같은 식 */
const pathY = (t: number) => ((26 - 80 * t * (1 - t)) * PATH_H) / 30;
function FlightPath({ progress }: {
    progress: number | null;
}) {
    const box = useRef<HTMLDivElement>(null);
    const [w, setW] = useState(0);
    const reduce = useReducedMotion();
    const t = useMotionValue(progress ?? 0);
    useEffect(() => {
        const el = box.current;
        if (!el)
            return;
        const ro = new ResizeObserver(() => setW(el.clientWidth));
        ro.observe(el);
        setW(el.clientWidth);
        return () => ro.disconnect();
    }, []);
    // 한 번의 이징으로 처음부터 끝까지 이어서 날린다 (구간마다 끊기지 않게)
    useEffect(() => {
        if (progress !== null) {
            const c = animate(t, progress, { duration: 0.6, ease: "easeOut" });
            return () => c.stop();
        }
        if (reduce) {
            t.set(0.5);
            return;
        }
        const c = animate(t, [0, 1], { duration: 3.6, ease: "easeInOut", repeat: Infinity, repeatDelay: 1.2 });
        return () => c.stop();
    }, [progress, reduce, t]);
    const x = useTransform(t, (v) => v * w);
    const y = useTransform(t, pathY);
    // 화면 비율에 맞춘 실제 진행 방향 (곡선의 기울기)
    const rotate = useTransform(t, (v) => (Math.atan2(((-80 + 160 * v) * PATH_H) / 30, w || 1) * 180) / Math.PI);
    const fade = useTransform(t, [0, 0.06, 0.94, 1], [0, 1, 1, 0]);
    return (<div ref={box} className="relative w-full" style={{ height: PATH_H }}>
      <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <path d="M0 26 Q50 -14 100 26" fill="none" stroke="white" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 4" vectorEffect="non-scaling-stroke"/>
      </svg>
      <span className="absolute -left-1 bottom-0 h-2 w-2 rounded-full bg-white"/>
      <span className="absolute -right-1 bottom-0 h-2 w-2 rounded-full border-2 border-white"/>
      {w > 0 && <motion.span className="absolute left-0 top-0 -ml-2.5 -mt-2.5 flex h-5 w-5 items-center justify-center text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.25)] will-change-transform" style={{ x, y, rotate, opacity: progress === null && !reduce ? fade : 1 }}>
        <Airplane className="h-5 w-5 rotate-90"/>
      </motion.span>}
    </div>);
}
function Tile({ label, value, highlight, big, hint }: {
    label: string;
    /** 라벨 옆 작은 표시 (예: 짐작한 값일 때 "예상") */
    hint?: string;
    value: React.ReactNode;
    highlight?: boolean;
    big?: boolean;
}) {
    const translateUI = useTranslation();
    return (<div className={cn("min-w-0 rounded-2xl px-2.5 py-2 transition-colors min-[440px]:py-2.5", highlight ? "bg-warning/10 ring-2 ring-warning" : "bg-fill")}>
      <p className={cn("truncate text-2xs font-semibold", highlight ? "text-warning" : "text-ink-muted")}>{translateUI(label)}{hint && <span className="ml-1 rounded bg-ink/[0.06] px-1 py-px text-[10px] font-bold text-ink-subtle">{hint}</span>}</p>
      <p className={cn("tabular truncate font-extrabold tracking-tight", big ? "text-2xl min-[440px]:text-xl" : "text-lg", value === "-" && "text-ink-subtle")}>{translateUI(value)}</p>
    </div>);
}
function Notch({ side }: {
    side: "left" | "right";
}) {
    return <span className={cn("absolute top-1/2 h-7 w-7 -translate-y-1/2 rounded-full bg-background shadow-[inset_0_1px_3px_rgba(15,18,34,0.08)]", side === "left" ? "-left-3.5" : "-right-3.5")}/>;
}
/** 절취선 */
export function TearLine() {
    return (<div className="relative h-7" aria-hidden>
      <Notch side="left"/>
      <Notch side="right"/>
      <div className="absolute inset-x-5 top-1/2 border-t-2 border-dashed border-border"/>
    </div>);
}
/** 운항 정보의 터미널, 없으면 공항·편명으로 짐작한 값 */
function terminalOf(real: string | null | undefined, airport: string, flightNumber: string) {
    if (real)
        return { value: /^\d+$/.test(real) ? `T${real}` : real, estimated: false };
    const guess = estimatedTerminal(airport, flightNumber);
    return { value: guess, estimated: Boolean(guess) };
}
export function FlightCard({ flight, onEdit, onDelete, onShowPass, onCalendar, onScan, footer, }: {
    flight: Flight;
    onEdit?: () => void;
    onDelete?: () => void;
    onShowPass?: () => void;
    onCalendar?: () => void;
    onScan?: () => void;
    footer?: React.ReactNode;
}) {
    const translateUI = useTranslation();
    const now = useNow();
    const dep = new Date(flight.departure_time);
    const arr = new Date(flight.arrival_time);
    const s = statusOf(flight);
    const brand = airlineInfo(flight.flight_number) ?? BRAND;
    const name = airlineName(flight) ?? s?.airline ?? "항공편";
    const boarding = new Date(effectiveDeparture(flight).getTime() - 40 * 60000);
    const gateChanged = Boolean(s?.prev_gate && s.departure.gate && s.prev_gate !== s.departure.gate);
    const progress = now >= arr ? 1 : now > dep ? (now.getTime() - dep.getTime()) / (arr.getTime() - dep.getTime()) : null;
    const duration = durationLabel(dep, arr);
    const from = flight.departure_airport;
    const to = flight.arrival_airport;
    const depTerminal = terminalOf(s?.departure.terminal, from, flight.flight_number);
    const arrTerminal = terminalOf(s?.arrival.terminal, to, flight.flight_number);
    return (<motion.article layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="overflow-hidden rounded-[28px] bg-white shadow-card">
      <header className="relative overflow-hidden px-5 pb-5 pt-4 text-white" style={{ backgroundImage: `linear-gradient(135deg, ${brand.from} 0%, ${brand.to} 100%)` }}>
        <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-white/15 blur-2xl"/>
        <div className="pointer-events-none absolute -bottom-20 -left-10 h-40 w-40 rounded-full bg-black/10 blur-2xl"/>

        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-white/75">{translateUI(name)}</p>
            <p className="text-xl font-extrabold tracking-tight">{translateUI(flight.flight_number)}</p>
          </div>
          <FlightCountdown flight={flight}/>
        </div>

        <div className="relative mt-4 flex items-end gap-3">
          <div className="min-w-0">
            <p className="text-[40px] font-black leading-none tracking-tight">{translateUI(from)}</p>
          </div>
          <div className="mb-2 min-w-0 flex-1 px-1">
            <FlightPath progress={progress}/>
          </div>
          <div className="min-w-0 text-right">
            <p className="text-[40px] font-black leading-none tracking-tight">{translateUI(to)}</p>
          </div>
        </div>
        <div className="relative mt-2 flex items-start justify-between gap-2 text-[13px]">
          <div className="min-w-0">
            <p className="truncate text-white/75">{translateUI(airportName(from, s?.departure.airport))}</p>
            <p className="tabular text-lg font-bold">{translateUI(format(dep, "HH:mm"))}</p>
          </div>
          <div className="shrink-0 pt-0.5 text-center text-white/75">
            <p className="font-semibold">{translateUI(format(dep, "M월 d일 (EEE)", { locale: ko }))}</p>
            {translateUI(duration && <p className="text-2xs">{translateUI(duration)}</p>)}
          </div>
          <div className="min-w-0 text-right">
            <p className="flex min-w-0 items-center justify-end gap-1 text-white/75">
              <span className="truncate">{translateUI(airportName(to, s?.arrival.airport))}</span>
              {arrTerminal.value && (<span className="tabular shrink-0 rounded-md bg-white/20 px-1.5 py-px text-[11px] font-bold text-white">
                  {arrTerminal.value}{arrTerminal.estimated && <span className="ml-0.5 font-semibold text-white/75">{translateUI("예상")}</span>}
                </span>)}
            </p>
            <p className="tabular text-lg font-bold">
              {translateUI(format(arr, "HH:mm"))}
              {translateUI(differenceInCalendarDays(arr, dep) > 0 && <sup className="ml-0.5 text-2xs">+{translateUI(differenceInCalendarDays(arr, dep))}</sup>)}
            </p>
          </div>
        </div>
      </header>

      <div className="px-4 pt-4">
        {/* 좁은 화면에서는 값이 잘리지 않도록 2×2 로 배치 */}
        <div className="grid grid-cols-2 gap-2 min-[440px]:grid-cols-4">
          <Tile label={translateUI("터미널")} value={depTerminal.value || "-"} hint={depTerminal.estimated ? translateUI("예상") : undefined} big/>
          <Tile label={translateUI(gateChanged ? "게이트 변경" : "게이트")} value={s?.departure.gate || "-"} highlight={gateChanged} big/>
          <Tile label={translateUI("좌석")} value={flight.seat || "-"} big/>
          <Tile label={translateUI("탑승")} value={format(boarding, "HH:mm")} big/>
        </div>
        {translateUI((flight.passenger_name || flight.booking_ref || flight.cabin) && (<dl className="mt-3 grid grid-cols-3 gap-2 px-1 text-xs">
            <div className="min-w-0">
              <dt className="text-ink-muted">{translateUI("탑승객")}</dt>
              <dd className="truncate font-bold">{translateUI(flight.passenger_name || "-")}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-ink-muted">{translateUI("예약번호")}</dt>
              <dd className="tabular truncate font-bold tracking-wide">{translateUI(flight.booking_ref || "-")}</dd>
            </div>
            <div className="min-w-0 text-right">
              <dt className="text-ink-muted">{translateUI("클래스")}</dt>
              <dd className="truncate font-bold">{translateUI(cabinLabel(flight.cabin) || "-")}</dd>
            </div>
          </dl>))}
      </div>

      <TearLine />

      <div className="flex flex-col gap-3 px-4 pb-4">
        {translateUI(footer)}

        {translateUI(flight.barcode_text && flight.barcode_format && onShowPass ? (<button type="button" onClick={onShowPass} className="press group flex items-center gap-3 rounded-2xl bg-ink p-2 pr-4 text-left text-white shadow-[0_10px_24px_-12px_rgba(15,18,34,0.6)]">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5">
              <BarcodeView text={flight.barcode_text} format={flight.barcode_format} className="max-h-full object-contain"/>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold">{translateUI("탑승권 보여주기")}</span>
              <span className="block text-xs text-white/60">{translateUI("오프라인에서도 바로 열려요")}</span>
            </span>
            <Expand className="h-5 w-5 text-white/70 transition-transform group-active:scale-90"/>
          </button>) : onScan ? (<button type="button" onClick={onScan} className="press flex h-12 items-center justify-center gap-2 rounded-2xl bg-primary/[0.08] text-sm font-bold text-primary">
            <Scan className="h-5 w-5" weight="bold"/>{translateUI("탑승권 바코드 연결하기")}</button>) : null)}

        {translateUI((onCalendar || onEdit || onDelete) && (<div className="-mx-1 -mb-1 flex items-center gap-1">
            {translateUI(onCalendar && (<button type="button" onClick={onCalendar} className="press flex h-11 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold text-ink-muted active:bg-fill">
                <CalendarPlus className="h-[18px] w-[18px]"/>{translateUI("캘린더에 추가")}</button>))}
            <span className="flex-1"/>
            {translateUI(onEdit && (<button type="button" onClick={onEdit} aria-label={translateUI("수정")} className="press flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted active:bg-fill">
                <Pencil className="h-5 w-5"/>
              </button>))}
            {translateUI(onDelete && (<button type="button" onClick={onDelete} aria-label={translateUI("삭제")} className="press flex h-11 w-11 items-center justify-center rounded-xl text-danger active:bg-danger/10">
                <Trash2 className="h-5 w-5"/>
              </button>))}
          </div>))}
      </div>
    </motion.article>);
}
