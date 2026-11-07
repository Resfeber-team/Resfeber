import { Bus, Car, Footprints } from "@/components/icons";
import { formatMoney } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { TransportLeg, TravelMode } from "@/types/db";

export const MODE_META: Record<TravelMode, { label: string; icon: typeof Bus; color: string }> = {
  walk: { label: "도보", icon: Footprints, color: "#10B981" },
  transit: { label: "대중교통", icon: Bus, color: "#6366F1" },
  taxi: { label: "택시", icon: Car, color: "#F59E0B" },
};

export function LegRow({ leg, currency, showRoute = true }: { leg: TransportLeg; currency: string; showRoute?: boolean }) {
  const meta = MODE_META[leg.mode];
  const Icon = meta.icon;
  return (
    <div className="flex gap-3">
      <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white" style={{ backgroundColor: meta.color }}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        {showRoute && (
          <p className="truncate text-sm font-bold">
            {leg.from.name} → {leg.to.name}
          </p>
        )}
        <p className="text-xs text-ink-muted">
          {meta.label} · {leg.durationMin}분 · {(leg.distanceM / 1000).toFixed(1)}km
          {leg.transfers > 0 && ` · 환승 ${leg.transfers}회`}
        </p>
        {leg.lines.length > 0 && <p className="mt-0.5 truncate text-xs text-secondary">{leg.lines.join(" → ")}</p>}
        {leg.alternatives.length > 1 && (
          <div className="mt-1 flex flex-wrap gap-1.5">
            {leg.alternatives
              .filter((a) => a.mode !== leg.mode)
              .map((a) => (
                <span key={a.mode} className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
                  {MODE_META[a.mode].label} {a.durationMin}분 · {formatMoney(a.cost, currency)}
                </span>
              ))}
          </div>
        )}
      </div>
      <p className={cn("shrink-0 text-sm font-bold", leg.cost === 0 && "text-success")}>
        {leg.cost === 0 ? "무료" : formatMoney(leg.cost, currency)}
        {leg.estimated && leg.cost > 0 && <span className="block text-right text-[10px] font-normal text-ink-muted">추정</span>}
      </p>
    </div>
  );
}
