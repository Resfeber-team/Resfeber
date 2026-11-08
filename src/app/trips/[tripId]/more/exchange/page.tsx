"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useState } from "react";
import { format } from "date-fns";
import { ArrowDownUp } from "@/components/icons";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useTrip } from "@/components/trip/trip-provider";
import { useExchangeRates } from "@/hooks/use-exchange-rates";
import { CURRENCIES, formatMoney } from "@/lib/constants";
const QUICK = [100, 500, 1000, 3000, 5000, 10000];
export default function ExchangePage() {
    const translateUI = useTranslation();
    const { trip } = useTrip();
    const { convert, timestamp, source, ready } = useExchangeRates();
    const [from, setFrom] = useState(trip.currency === "KRW" ? "USD" : trip.currency);
    const [to, setTo] = useState("KRW");
    const [amount, setAmount] = useState("1000");
    const value = Number(amount.replace(/,/g, "")) || 0;
    const result = convert(value, from, to);
    const select = (v: string, onChange: (v: string) => void, id: string) => (<select id={id} className="field font-semibold" value={v} onChange={(e) => onChange(e.target.value)}>
      {translateUI(CURRENCIES.map((c) => (<option key={c.code} value={c.code}>
          {translateUI(c.code)} · {translateUI(c.label)}
        </option>)))}
    </select>);
    return (<TabPage>
      <PageHeader title={translateUI("환율 계산기")} back={`/trips/${trip.id}/more`}/>
      <Card className="flex flex-col gap-4">
        <div>
          <Label htmlFor="from">{translateUI("보낼 통화")}</Label>
          {translateUI(select(from, setFrom, "from"))}
          <Input className="mt-2 text-right text-2xl font-bold" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} aria-label={translateUI("금액")}/>
        </div>
        <div className="flex justify-center">
          <Button variant="soft" size="icon" className="rounded-full" aria-label={translateUI("통화 바꾸기")} onClick={() => {
            setFrom(to);
            setTo(from);
        }}>
            <ArrowDownUp />
          </Button>
        </div>
        <div>
          <Label htmlFor="to">{translateUI("받을 통화")}</Label>
          {translateUI(select(to, setTo, "to"))}
          <p className="mt-2 rounded-xl bg-surface px-4 py-3 text-right text-2xl font-bold text-primary">
            {translateUI(ready && Number.isFinite(result) ? formatMoney(result, to) : "—")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {translateUI(QUICK.map((q) => (<Button key={q} size="sm" variant="outline" onClick={() => setAmount(String(q))}>
              {translateUI(formatMoney(q, from))}
            </Button>)))}
        </div>
      </Card>
      {translateUI(timestamp && (<p className="mt-3 text-center text-xs text-ink-muted">
          {translateUI(format(new Date(timestamp), "M/d HH:mm"))}{translateUI(" 기준 ")}{translateUI(source === "fallback" && "· 참고용 기본 환율")}
        </p>))}
    </TabPage>);
}
