"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useExchangeRates } from "@/hooks/use-exchange-rates";
import { formatMoney } from "@/lib/constants";
import { cn } from "@/lib/utils";
/** 현지 통화 금액 + 원화 환산 병기 */
export function Money({ amount, currency, className, krwClassName }: {
    amount: number;
    currency: string;
    className?: string;
    krwClassName?: string;
}) {
    const translateUI = useTranslation();
    const { convert } = useExchangeRates();
    const krw = currency === "KRW" ? null : convert(amount, currency, "KRW");
    return (<span className={className}>
      {translateUI(formatMoney(amount, currency))}
      {translateUI(krw != null && Number.isFinite(krw) && <span className={cn("ml-1 text-ink-muted", krwClassName)}>(≈{translateUI(formatMoney(Math.round(krw), "KRW"))})</span>)}
    </span>);
}
