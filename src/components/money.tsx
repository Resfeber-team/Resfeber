"use client";

import { useExchangeRates } from "@/hooks/use-exchange-rates";
import { formatMoney } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** 현지 통화 금액 + 원화 환산 병기 */
export function Money({ amount, currency, className, krwClassName }: { amount: number; currency: string; className?: string; krwClassName?: string }) {
  const { convert } = useExchangeRates();
  const krw = currency === "KRW" ? null : convert(amount, currency, "KRW");
  return (
    <span className={className}>
      {formatMoney(amount, currency)}
      {krw != null && Number.isFinite(krw) && <span className={cn("ml-1 text-ink-muted", krwClassName)}>(≈{formatMoney(Math.round(krw), "KRW")})</span>}
    </span>
  );
}
