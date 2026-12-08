"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { formatDate, todayISO } from "@/lib/date";
import { cn } from "@/lib/utils";
/** 가로 스크롤 날짜 선택 (선택된 날짜가 가운데로 오도록 스크롤) */
export function DayPager({ days, index, onChange, renderExtra, }: {
    days: string[];
    index: number;
    onChange: (i: number) => void;
    /** 날짜 칩 아래 보조 정보 (날씨 아이콘 등) */
    renderExtra?: (date: string) => React.ReactNode;
}) {
    const translateUI = useTranslation();
    const scroller = useRef<HTMLDivElement>(null);
    const today = todayISO();
    useEffect(() => {
        const el = scroller.current?.querySelector<HTMLElement>(`[data-day="${index}"]`);
        if(el&&scroller.current)scroller.current.scrollTo({left:el.offsetLeft-(scroller.current.clientWidth-el.clientWidth)/2,behavior:"smooth"});
    }, [index]);
    return (<div ref={scroller} onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()} className="no-scrollbar -mx-4 flex snap-x gap-2 overflow-x-auto px-4 py-1 lg:mx-0 lg:gap-2.5 lg:px-0">
      {translateUI(days.map((d, i) => {
            const active = i === index;
            const isToday = d === today;
            return (<button key={d} type="button" data-day={i} onClick={() => onChange(i)} aria-pressed={active} className={cn("relative flex min-w-[64px] shrink-0 snap-center flex-col items-center rounded-2xl px-3 pb-2 pt-1.5 transition-colors duration-200 lg:min-w-[88px] lg:max-w-[150px] lg:flex-1 lg:py-2.5 lg:hover:bg-fill/70", active ? "text-white" : "bg-white text-ink shadow-[0_1px_2px_rgba(15,18,34,0.06)] ring-1 ring-border/80")}>
            {translateUI(active && (<motion.span layoutId="day-pill" className="absolute inset-0 rounded-2xl bg-ink shadow-[0_8px_20px_-8px_rgba(15,18,34,0.55)]" transition={{ type: "spring", stiffness: 500, damping: 40 }}/>))}
            <span className={cn("relative text-[11px] font-bold", active ? "text-white/60" : "text-ink-subtle")}>DAY {translateUI(i + 1)}</span>
            <span className="relative text-[15px] font-extrabold tabular">{translateUI(formatDate(d, "M.d"))}</span>
            <span className={cn("relative text-[11px] font-semibold", active ? "text-white/70" : isToday ? "text-primary" : "text-ink-muted")}>
              {translateUI(isToday ? "오늘" : formatDate(d, "EEE"))}
            </span>
            {translateUI(renderExtra && <span className="relative mt-0.5 flex h-5 items-center">{translateUI(renderExtra(d))}</span>)}
          </button>);
        }))}
    </div>);
}
export function useSwipe(onLeft: () => void, onRight: () => void) {
    const start = useRef<{
        x: number;
        y: number;
    } | null>(null);
    return {
        onTouchStart: (e: React.TouchEvent) => {
            if((e.target as HTMLElement).closest('[role="dialog"], [data-vaul-no-drag]')){start.current=null;return;}
            start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        },
        onTouchEnd: (e: React.TouchEvent) => {
            if (!start.current)
                return;
            const dx = e.changedTouches[0].clientX - start.current.x;
            const dy = e.changedTouches[0].clientY - start.current.y;
            start.current = null;
            if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
                if (dx < 0)
                    onLeft();
                else
                    onRight();
            }
        },
    };
}
