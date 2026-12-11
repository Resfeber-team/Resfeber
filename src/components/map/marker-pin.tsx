"use client";
import {memo} from "react";
import { useTranslation } from "@/components/i18n/language-provider";
import { CATEGORY_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { MarkerCategory } from "@/types/db";
/** 선택한 장소 물방울 핀 (38×48, 끝이 좌표를 가리킨다) */
const DROP = "M19 47c-1.2 0-2.2-.7-2.8-1.7C10.4 35.6 2 27.6 2 18.5 2 9.1 9.6 1.5 19 1.5S36 9.1 36 18.5c0 9.1-8.4 17.1-14.2 26.8-.6 1-1.6 1.7-2.8 1.7z";
/**
 * 지도 마커 (카카오맵처럼): 평소엔 좌표 위 작은 색 동그라미와 그 아래 테두리 글자,
 * 선택되면 물방울 핀으로 바뀐다. order가 있으면 아이콘 대신 일정 순번을 보여준다.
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
    const base = CATEGORY_META[category] ?? CATEGORY_META.other;
    const tinted = Boolean(order && tint);
    const color = tinted ? tint! : base.color;
    const Icon = base.icon;
    if (selected) {
        return (<div className="relative z-10 flex animate-pop-in flex-col items-center" style={{ transformOrigin: "50% 100%" }}>
        <svg width="38" height="48" viewBox="0 0 38 48" className="drop-shadow-[0_4px_5px_rgba(15,18,34,0.3)]" aria-hidden>
          <path d={DROP} fill={color} stroke="#fff" strokeWidth="2.5"/>
          <circle cx="19" cy="18.5" r="10" fill="#fff"/>
        </svg>
        <span className="absolute left-0 top-[8.5px] flex h-5 w-[38px] items-center justify-center" style={{ color }}>
          {order ? <span className="tabular text-[12px] font-extrabold leading-none text-night">{order}</span> : <Icon weight="fill" className="h-[13px] w-[13px]"/>}
        </span>
        {label && <span className="map-label map-label--strong">{label}</span>}
      </div>);
    }
    return (<div className={cn("relative translate-y-[11px] transition-opacity duration-300", dimmed && "opacity-45 saturate-50")}>
      <div className="flex h-[22px] w-[22px] animate-pop-in items-center justify-center rounded-full border-2 border-white text-white shadow-[0_1px_4px_rgba(15,18,34,0.35)]" style={{ backgroundColor: color }}>
        {order ? <span className={cn("tabular text-[11px] font-extrabold leading-none", tinted && "text-night")}>{order}</span> : <Icon weight="fill" className="h-3 w-3"/>}
      </div>
      {label && !compact && <span className="map-label">{label}</span>}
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
