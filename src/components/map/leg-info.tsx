import { Bus, Car, Footprints, TrainFront } from "@/components/icons";
import type { DirectionsRoute } from "@/lib/server/directions";
import { formatMoney } from "@/lib/constants";
import { formatDuration } from "@/lib/geo";

/** 구간 이동 수단 아이콘 */
export function ModeIcon({ route, className }: {
    route: DirectionsRoute | null;
    className?: string;
}) {
    if (!route || route.mode === "WALK")
        return <Footprints weight="fill" className={className}/>;
    if (route.mode === "DRIVE")
        return <Car weight="fill" className={className}/>;
    return route.steps.some((s) => s.transit?.vehicle === "BUS") ? <Bus weight="fill" className={className}/> : <TrainFront weight="fill" className={className}/>;
}

/** "대중교통 45분 · 긴자선 → 야마노테선" 같은 한 줄 요약 */
export function legLabel(route: DirectionsRoute | null) {
    if (!route)
        return "이동";
    // 같은 노선을 이어 타면(직통 운행 등) 한 번만 쓴다
    const lines = route.steps.filter((s) => s.transit).map((s) => s.transit!.line).filter((line, i, all) => line !== all[i - 1]);
    const mode = route.mode === "WALK" ? "도보" : route.mode === "DRIVE" ? "차량" : "대중교통";
    return `${mode} ${formatDuration(route.durationSec)}${lines.length ? ` · ${lines.slice(0, 2).join(" → ")}` : ""}`;
}

/** 구간 요금 (확정 요금 우선, 없으면 추정 요금) */
export function legFare(route: DirectionsRoute | null) {
    if (!route)
        return null;
    if (route.fare?.amount)
        return formatMoney(route.fare.amount, route.fare.currency);
    const est = route.fareEstimate;
    if (est?.amount)
        return `${est.source === "estimate" ? "≈ " : ""}${formatMoney(est.amount, est.currency)}`;
    return null;
}
