"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { Bus, Car, Footprints } from "@/components/icons";
import { formatMoney } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { TransportLeg, TravelMode } from "@/types/db";
export const MODE_META: Record<TravelMode, {
    label: string;
    icon: typeof Bus;
    color: string;
}> = {
    walk: { label: "도보", icon: Footprints, color: "#10B981" },
    transit: { label: "대중교통", icon: Bus, color: "#6366F1" },
    taxi: { label: "택시", icon: Car, color: "#F59E0B" },
};
export function LegRow({ leg, currency, showRoute = true }: {
    leg: TransportLeg;
    currency: string;
    showRoute?: boolean;
}) {
    const translateUI = useTranslation();
    const meta = MODE_META[leg.mode];
    const Icon = meta.icon;
    return (<div className="flex gap-3">
      <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white" style={{ backgroundColor: meta.color }}>
        <Icon className="h-4 w-4"/>
      </span>
      <div className="min-w-0 flex-1">
        {translateUI(showRoute && (<p className="truncate text-sm font-bold">
            {translateUI(leg.from.name)} → {translateUI(leg.to.name)}
          </p>))}
        <p className="text-xs text-ink-muted">
          {translateUI(meta.label)} · {translateUI(leg.durationMin)}{translateUI("분 · ")}{translateUI((leg.distanceM / 1000).toFixed(1))}km
          {translateUI(leg.transfers > 0 && ` · 환승 ${leg.transfers}회`)}
        </p>
        {translateUI(leg.lines.length > 0 && <p className="mt-0.5 truncate text-xs text-secondary">{translateUI(leg.lines.join(" → "))}</p>)}
        {translateUI(leg.alternatives.length > 1 && (<div className="mt-1 flex flex-wrap gap-1.5">
            {translateUI(leg.alternatives
                .filter((a) => a.mode !== leg.mode)
                .map((a) => (<span key={a.mode} className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
                  {translateUI(MODE_META[a.mode].label)} {translateUI(a.durationMin)}{translateUI("분 · ")}{translateUI(a.mode === "walk" && a.cost === 0 ? "무료" : a.cost > 0 ? formatMoney(a.cost, currency) : "요금 확인 필요")}
                </span>)))}
          </div>))}
      </div>
      <p className={cn("shrink-0 text-sm font-bold", leg.cost === 0 && leg.mode === "walk" && "text-success")}>
        {translateUI(leg.mode === "walk" && leg.cost === 0 ? "무료" : leg.cost > 0 ? formatMoney(leg.cost, currency) : "요금 확인 필요")}
        {translateUI(leg.estimated && leg.cost > 0 && <span className="block text-right text-[10px] font-normal text-ink-muted">{translateUI("추정")}</span>)}
      </p>
    </div>);
}
