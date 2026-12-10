"use client";
import { useEffect } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "@/components/i18n/language-provider";
import { ChevronLeft, ChevronRight, Clock, Info, X } from "@/components/icons";
import { ModeIcon, legFare, legLabel } from "@/components/map/leg-info";
import type { RouteLeg, Stop } from "@/hooks/use-route";
import { cn } from "@/lib/utils";

/**
 * 일정 따라가기: 하루 일정을 지도 위에서 한 단계씩 넘겨 본다.
 * 지금 장소, 다음 이동(수단·시간·요금), 진행 막대, 이전/다음 버튼.
 */
export function DayFollow({ stops, legs, index, color, dayNumber, nextDayNumber, onIndex, onNextDay, onDetails, onClose }: {
    stops: Stop[];
    legs: RouteLeg[] | null;
    index: number;
    color: string;
    dayNumber: number;
    /** 다음 날 일정이 있으면 Day 번호 */
    nextDayNumber: number | null;
    onIndex: (i: number) => void;
    onNextDay: () => void;
    onDetails: (markerId: string) => void;
    onClose: () => void;
}) {
    const t = useTranslation();
    const stop = stops[index];
    const next = stops[index + 1] ?? null;
    const leg = next ? legs?.[index] ?? null : null;
    const last = !next;

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement | null;
            if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)))
                return;
            if (e.key === "ArrowRight" && index < stops.length - 1)
                onIndex(index + 1);
            else if (e.key === "ArrowLeft" && index > 0)
                onIndex(index - 1);
            else if (e.key === "Escape")
                onClose();
            else
                return;
            e.preventDefault();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [index, stops.length, onIndex, onClose]);

    if (!stop)
        return null;
    const time = stop.item.time?.slice(0, 5);
    const fare = legFare(leg?.route ?? null);

    return (<motion.section role="region" aria-label={t("일정 따라가기")} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }} className="glass-panel pointer-events-auto absolute inset-x-3 bottom-nav-offset z-20 rounded-[26px] p-4 lg:inset-x-auto lg:bottom-6 lg:left-[calc(var(--side-w)+12px)] lg:w-[400px]">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[14px] font-extrabold text-night shadow-[0_6px_14px_-6px_rgba(15,18,34,0.5)]" style={{ backgroundColor: color }}>{stop.order}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-bold text-ink-subtle">
            Day {dayNumber} · {index + 1} / {stops.length}
            {time && <span className="ml-1.5 inline-flex items-center gap-0.5 font-semibold"><Clock className="h-3 w-3"/>{time}</span>}
          </p>
          <motion.h3 key={stop.marker.id} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.18 }} className="truncate text-[17px] font-extrabold tracking-tight text-ink">{t(stop.marker.name)}</motion.h3>
        </div>
        <button type="button" aria-label={t("장소 정보")} onClick={() => onDetails(stop.marker.id)} className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-black/5">
          <Info className="h-[18px] w-[18px]"/>
        </button>
        <button type="button" aria-label={t("따라가기 끝내기")} onClick={onClose} className="press -mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-black/5">
          <X className="h-[18px] w-[18px]"/>
        </button>
      </div>

      <ol className="mt-3 flex items-center" aria-label={t("진행")}>
        {stops.map((s, i) => (<li key={s.marker.id} className={cn("flex items-center", i > 0 && "flex-1")}>
            {i > 0 && <span className="mx-0.5 h-[3px] flex-1 rounded-full transition-colors duration-300" style={{ backgroundColor: i <= index ? color : "rgba(15,18,34,0.1)" }}/>}
            <button type="button" aria-label={`${s.order}. ${t(s.marker.name)}`} aria-current={i === index ? "step" : undefined} onClick={() => onIndex(i)} className="flex h-6 w-6 items-center justify-center">
              <span className={cn("rounded-full transition-all duration-300", i === index ? "h-3.5 w-3.5 ring-[3px] ring-white" : "h-2.5 w-2.5")} style={{ backgroundColor: i <= index ? color : "rgba(15,18,34,0.18)" }}/>
            </button>
          </li>))}
      </ol>

      <div className="mt-2 flex min-h-[40px] items-center gap-2.5 rounded-2xl bg-black/[0.035] px-3 py-2">
        {next ? (<>
            <ModeIcon route={leg?.route ?? null} className="h-4 w-4 shrink-0" />
            <p className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink-muted">
              {!legs || leg?.pending ? t("경로 찾는 중") : t(legLabel(leg?.route ?? null))}
            </p>
            {fare && <span className="shrink-0 text-[12px] font-bold text-ink">{t(fare)}</span>}
          </>) : (<p className="text-[12.5px] font-semibold text-ink-muted">{t("오늘 일정의 마지막 장소예요")}</p>)}
      </div>

      <div className="mt-3 flex gap-2">
        <button type="button" disabled={index === 0} onClick={() => onIndex(index - 1)} className="press flex h-11 items-center gap-1 rounded-2xl bg-black/[0.05] px-3.5 text-[13.5px] font-bold text-ink disabled:opacity-35">
          <ChevronLeft className="h-4 w-4"/>{t("이전")}
        </button>
        {last ? (nextDayNumber ? (<button type="button" onClick={onNextDay} className="press flex h-11 min-w-0 flex-1 items-center justify-center gap-1 rounded-2xl bg-night px-4 text-[13.5px] font-bold text-white">
              <span className="truncate">{t(`Day ${nextDayNumber}로 이어가기`)}</span><ChevronRight className="h-4 w-4 shrink-0"/>
            </button>) : (<button type="button" onClick={onClose} className="press flex h-11 flex-1 items-center justify-center rounded-2xl bg-night px-4 text-[13.5px] font-bold text-white">{t("따라가기 끝내기")}</button>)) : (<button type="button" onClick={() => onIndex(index + 1)} className="press flex h-11 min-w-0 flex-1 items-center gap-2 rounded-2xl bg-night pl-2 pr-4 text-[13.5px] font-bold text-white">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold text-night" style={{ backgroundColor: color }}>{next.order}</span>
            <span className="min-w-0 flex-1 truncate text-left">{t("다음")} · {t(next.marker.name)}</span><ChevronRight className="h-4 w-4 shrink-0"/>
          </button>)}
      </div>
    </motion.section>);
}
