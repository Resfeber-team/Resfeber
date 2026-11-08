"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { formatMoney } from "@/lib/constants";
import type { Fare } from "@/lib/transport-fares";
export function FareLabel({ fare }: {
    fare?: Fare;
}) {
    const translateUI = useTranslation();
    if (!fare || fare.amount == null || fare.source === "unknown")
        return <>{translateUI("요금 확인 필요")}</>;
    if (fare.source === "free")
        return <>{translateUI("무료")}</>;
    if (fare.source === "api")
        return <>{translateUI(formatMoney(fare.amount, fare.currency))}{translateUI(" · 조회 요금")}</>;
    return <>{translateUI(fare.min != null && fare.max != null ? `${formatMoney(fare.min, fare.currency)}~${formatMoney(fare.max, fare.currency)}` : formatMoney(fare.amount, fare.currency))}{translateUI(" · 추정")}</>;
}
