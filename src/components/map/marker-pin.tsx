"use client";
import {memo} from "react";
import { useTranslation } from "@/components/i18n/language-provider";
import { CATEGORY_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { MarkerCategory } from "@/types/db";
/**
 * 지도 마커: 평소엔 아이콘 + 이름 알약, 선택되면 색이 채워지며 살짝 튀어오른다.
 * order가 있으면 일정 순번 배지를 보여준다.
 */
export const MarkerPin = memo(function MarkerPin({ category, selected, label, order, dimmed, compact, tint, }: {
    category: MarkerCategory;
    /** 일정 순번 핀 색 (Day 색) */
    tint?: string;
    selected?: boolean;
    label?: string;
    order?: number | null;
    dimmed?: boolean;
    compact?: boolean;
}) {
    const translateUI = useTranslation();
    const base = CATEGORY_META[category] ?? CATEGORY_META.other;
    const tinted = Boolean(order && tint);
    const meta = tinted ? { ...base, color: tint! } : base;
    const Icon = meta.icon;
    return (<div className={cn("group relative flex animate-pop-in flex-col items-center transition-[transform,opacity] duration-300 ease-spring", selected ? "z-10 -translate-y-1 scale-[1.12]" : "hover:-translate-y-0.5", dimmed && !selected && "opacity-45 saturate-50")} style={{ transformOrigin: "50% 100%" }}>
      <div className={cn("flex items-center gap-1.5 rounded-full p-[3px] pr-2.5 shadow-[0_6px_16px_-6px_rgba(15,18,34,0.45),0_0_0_1px_rgba(15,18,34,0.06)] transition-colors duration-300", compact && !selected && "pr-[3px]", selected ? (tinted ? "text-night" : "text-white") : "bg-white text-ink")} style={selected ? { backgroundColor: meta.color, boxShadow: `0 10px 24px -8px ${meta.color}AA, 0 0 0 3px #fff` } : undefined}>
        <span className={cn("relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white", selected && (tinted ? "bg-white/45" : "bg-white/25"))} style={selected ? undefined : { backgroundColor: meta.color }}>
          {translateUI(order ? <span className={cn("text-[12px] font-extrabold tabular", tinted && "text-night")}>{translateUI(order)}</span> : <Icon weight="fill" className="h-[15px] w-[15px]"/>)}
        </span>
        {translateUI(label && (!compact || selected) && <span className="max-w-[128px] truncate text-[12.5px] font-bold tracking-tight">{translateUI(label)}</span>)}
      </div>
      <span className="-mt-[5px] h-2.5 w-2.5 rotate-45 rounded-[2px] shadow-[2px_2px_3px_-1px_rgba(15,18,34,0.25)]" style={{ backgroundColor: selected ? meta.color : "#fff" }}/>
      {translateUI(selected && <span className="absolute -bottom-1 h-1.5 w-6 rounded-full bg-black/20 blur-[2px]"/>)}
    </div>);
});
/** 검색 결과 등 임시 장소 마커 */
export const ResultPin = memo(function ResultPin({ selected, label, index }: {
    selected?: boolean;
    label?: string;
    index?: number;
}) {
    const translateUI = useTranslation();
    return (<div className={cn("flex flex-col items-center transition-transform duration-300 ease-spring", selected && "-translate-y-1 scale-110")} style={{ transformOrigin: "50% 100%" }}>
      <div className={cn("flex items-center gap-1 rounded-full px-2 py-1 text-[12px] font-bold shadow-[0_6px_16px_-6px_rgba(15,18,34,0.5)]", selected ? "bg-accent text-white ring-[3px] ring-white" : "bg-ink text-white")}>
        {translateUI(index != null && <span className="tabular">{translateUI(index + 1)}</span>)}
        {translateUI(label && selected && <span className="max-w-[140px] truncate">{translateUI(label)}</span>)}
      </div>
      <span className={cn("-mt-1 h-2 w-2 rotate-45", selected ? "bg-accent" : "bg-ink")}/>
    </div>);
});
