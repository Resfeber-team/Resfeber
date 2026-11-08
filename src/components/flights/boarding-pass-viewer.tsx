"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { AnimatePresence, motion } from "framer-motion";
import { Airplane, Barcode, SunDim, X } from "@/components/icons";
import { BarcodeView } from "@/components/flights/barcode-view";
import { airlineName, airportName, cabinLabel, effectiveDeparture, statusOf } from "@/lib/flight";
import { cn } from "@/lib/utils";
import type { Flight } from "@/types/db";
/** 화면 꺼짐 방지 (지원하지 않으면 조용히 무시) */
function useWakeLock(active: boolean) {
    const [locked, setLocked] = useState(false);
    useEffect(() => {
        if (!active)
            return;
        type Sentinel = {
            release: () => Promise<void>;
            addEventListener: (t: "release", cb: () => void) => void;
        };
        const nav = navigator as Navigator & {
            wakeLock?: {
                request: (t: "screen") => Promise<Sentinel>;
            };
        };
        if (!nav.wakeLock)
            return;
        let sentinel: Sentinel | null = null;
        let alive = true;
        const acquire = async () => {
            try {
                const s = await nav.wakeLock!.request("screen");
                if (!alive)
                    return s.release();
                sentinel = s;
                setLocked(true);
                s.addEventListener("release", () => setLocked(false));
            }
            catch {
                setLocked(false);
            }
        };
        acquire();
        // 다른 앱에 다녀오면 다시 잠금
        const onVisible = () => document.visibilityState === "visible" && acquire();
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            alive = false;
            document.removeEventListener("visibilitychange", onVisible);
            sentinel?.release().catch(() => undefined);
            setLocked(false);
        };
    }, [active]);
    return locked;
}
function Info({ label, value, className }: {
    label: string;
    value: React.ReactNode;
    className?: string;
}) {
    const translateUI = useTranslation();
    return (<div className={cn("min-w-0", className)}>
      <p className="text-2xs font-semibold uppercase tracking-wide text-ink-muted">{translateUI(label)}</p>
      <p className="tabular truncate text-xl font-extrabold tracking-tight">{translateUI(value || "-")}</p>
    </div>);
}
export function BoardingPassViewer({ flight, onClose }: {
    flight: Flight | null;
    onClose: () => void;
}) {
    const translateUI = useTranslation();
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);
    const locked = useWakeLock(Boolean(flight));
    const status = flight ? statusOf(flight) : null;
    // Esc 로 닫기 + 뒤 화면 스크롤 잠금
    useEffect(() => {
        if (!flight)
            return;
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            window.removeEventListener("keydown", onKey);
            document.body.style.overflow = prev;
        };
    }, [flight, onClose]);
    if (!mounted)
        return null;
    return createPortal(<AnimatePresence>
      {translateUI(flight && (<motion.div key={flight.id} role="dialog" aria-modal="true" aria-label={translateUI("탑승권")} className="fixed inset-0 z-[70] flex flex-col bg-white text-ink" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 380, damping: 38 }} drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(_, info) => {
                if (info.offset.y > 120 || info.velocity.y > 600)
                    onClose();
            }}>
          <div className="mx-auto mt-[max(0.5rem,env(safe-area-inset-top))] h-[5px] w-10 shrink-0 rounded-full bg-ink/10"/>
          <div className="flex items-center justify-between px-4 pt-1">
            <div className="flex items-center gap-2 text-sm font-bold">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-white">
                <Airplane className="h-4 w-4 rotate-45"/>
              </span>
              {translateUI(airlineName(flight) ?? "탑승권")}
            </div>
            <button type="button" onClick={onClose} aria-label={translateUI("닫기")} className="press flex h-11 w-11 items-center justify-center rounded-full bg-fill text-ink-muted">
              <X className="h-5 w-5"/>
            </button>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="mt-4 flex items-end justify-between">
              <div>
                <p className="text-5xl font-black leading-none tracking-tight">{translateUI(flight.departure_airport)}</p>
                <p className="mt-1 text-sm text-ink-muted">{translateUI(airportName(flight.departure_airport, status?.departure.airport))}</p>
              </div>
              <div className="mb-6 flex flex-1 items-center gap-1 px-3 text-ink-subtle">
                <span className="h-px flex-1 border-t-2 border-dashed border-border"/>
                <Airplane className="h-5 w-5 rotate-90 text-primary"/>
                <span className="h-px flex-1 border-t-2 border-dashed border-border"/>
              </div>
              <div className="text-right">
                <p className="text-5xl font-black leading-none tracking-tight">{translateUI(flight.arrival_airport)}</p>
                <p className="mt-1 text-sm text-ink-muted">{translateUI(airportName(flight.arrival_airport, status?.arrival.airport))}</p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-x-3 gap-y-4">
              <Info label={translateUI("편명")} value={flight.flight_number}/>
              <Info label={translateUI("날짜")} value={format(new Date(flight.departure_time), "M.d (EEE)", { locale: ko })}/>
              <Info label={translateUI("출발")} value={format(effectiveDeparture(flight), "HH:mm")} className="text-right"/>
              <Info label={translateUI("게이트")} value={status?.departure.gate}/>
              <Info label={translateUI("좌석")} value={flight.seat}/>
              <Info label={translateUI("탑승")} value={format(new Date(effectiveDeparture(flight).getTime() - 40 * 60000), "HH:mm")} className="text-right"/>
            </div>

            <div className="mt-6 border-t-2 border-dashed border-border pt-5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate text-lg font-extrabold tracking-tight">{translateUI(flight.passenger_name || "탑승객")}</p>
                <p className="shrink-0 text-sm font-semibold text-ink-muted">
                  {translateUI([cabinLabel(flight.cabin), flight.booking_ref].filter(Boolean).join(" · "))}
                </p>
              </div>
            </div>

            <div className="flex flex-1 flex-col items-center justify-center py-6">
              {translateUI(flight.barcode_text && flight.barcode_format ? (<div className={cn("w-full rounded-2xl bg-white", flight.barcode_format === "pdf417" ? "" : "max-w-[320px]")}>
                  <BarcodeView text={flight.barcode_text} format={flight.barcode_format}/>
                </div>) : (<div className="flex flex-col items-center gap-2 text-center text-sm text-ink-muted">
                  <Barcode className="h-10 w-10"/>{translateUI("연결된 바코드가 없어요")}</div>))}
            </div>

            <div className="flex items-center justify-center gap-2 rounded-2xl bg-fill px-4 py-3 text-xs font-medium text-ink-muted">
              <SunDim className="h-4 w-4 shrink-0"/>
              {translateUI(locked ? "화면이 꺼지지 않게 유지 중이에요 · 밝기를 최대로 올려 주세요" : "스캔이 잘 되도록 화면 밝기를 최대로 올려 주세요")}
            </div>
          </div>
        </motion.div>))}
    </AnimatePresence>, document.body);
}
