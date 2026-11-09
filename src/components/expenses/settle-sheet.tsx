"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Check, Share2 } from "@/components/icons";
import { BottomSheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useExchangeRates } from "@/hooks/use-exchange-rates";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/card";
import { useTrip } from "@/components/trip/trip-provider";
import { useExpenses, useSettlements } from "@/hooks/use-trip-data";
import { useOnline } from "@/hooks/use-online";
import { formatMoney } from "@/lib/constants";
import { kakaoPayLink, tossLink, type Transfer } from "@/lib/settlement";
import { copyAmount } from "@/lib/payment-links";
import { insertSettlement, deleteSettlement } from "@/lib/expense-actions";
export function SettleSheet({ open, onOpenChange, transfers }: {
    open: boolean;
    onOpenChange: (o: boolean) => void;
    transfers: Transfer[];
}) {
    const translateUI = useTranslation();
    const { trip, me, memberById, memberName, displayCurrency } = useTrip();
    const { convert } = useExchangeRates();
    const money = (krw: number) => { const value = convert(krw, "KRW", displayCurrency); return Number.isFinite(value) ? formatMoney(value, displayCurrency) : formatMoney(krw, "KRW"); };
    const { data: expenses } = useExpenses(trip.id);
    const history = useSettlements(trip.id);
    const online = useOnline();
    const [busy, setBusy] = useState<string | null>(null);
    const pending = useRef(false);
    const [amounts, setAmounts] = useState<Record<string, string>>({});
    const markDone = async (t: Transfer) => {
        if (pending.current || !online)
            return;
        const key = `${t.from}:${t.to}`;
        const amount = Number(amounts[key] ?? t.amount);
        if (!Number.isSafeInteger(amount) || amount <= 0 || amount > t.amount)
            return void toast.error(translateUI("남은 금액 이내의 원 단위 금액을 입력해 주세요."));
        if (!window.confirm(translateUI(`${memberName(t.from)} → ${memberName(t.to)} ${formatMoney(amount, "KRW")} 송금이 실제로 완료됐나요?`)))
            return;
        pending.current = true;
        setBusy(key);
        try {
            const ledger = expenses
                .map((e) => [e.id, e.amount, e.amount_krw, e.currency, e.paid_by, (e.expense_splits ?? []).map((s) => [s.user_id, s.amount]).sort()])
                .sort();
            const state = JSON.stringify([trip.id, t.from, t.to, amount, ledger, history.data.map((s) => [s.id, s.amount_krw]).sort()]);
            const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(state));
            const hex = Array.from(new Uint8Array(digest))
                .map((v) => v.toString(16).padStart(2, "0"))
                .join("");
            const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
            const row = {
                id,
                trip_id: trip.id,
                from_user: t.from,
                to_user: t.to,
                amount_krw: amount,
                created_at: new Date().toISOString(),
                created_by: me.id,
            };
            const error = await insertSettlement(row);
            if (error)
                throw error;
            history.setData((p) => (p.some((s) => s.id === id) ? p : [row, ...p]));
            setAmounts((p) => {
                const next = { ...p };
                delete next[key];
                return next;
            });
            toast.success(translateUI("송금 완료로 기록했어요."));
        }
        catch {
            toast.error(translateUI("기록하지 못했어요. 다시 시도해 주세요."));
        }
        finally {
            pending.current = false;
            setBusy(null);
        }
    };
    const undo = async (id: string) => {
        if (!online || pending.current || !window.confirm(translateUI("이 송금 완료 기록을 취소할까요? 실제 송금은 취소되지 않아요.")))
            return;
        pending.current = true;
        setBusy(id);
        try {
            const error = await deleteSettlement(id);
            if (error)
                throw error;
            history.setData((p) => p.filter((s) => s.id !== id));
            toast.success(translateUI("완료 기록을 취소했어요."));
        }
        catch {
            toast.error(translateUI("취소하지 못했어요."));
        }
        finally {
            pending.current = false;
            setBusy(null);
        }
    };
    const share = async () => {
        const text = [translateUI(`[${trip.name}] 정산 결과`), ...transfers.map((t) => `${memberName(t.from)} → ${memberName(t.to)} ${money(t.amount)}`)].join("\n");
        try {
            if (navigator.share)
                await navigator.share({ title: translateUI(`${trip.name} 정산`), text });
            else {
                await navigator.clipboard.writeText(text);
                toast.success(translateUI("정산 내용을 복사했어요."));
            }
        }
        catch (e) {
            if ((e as Error).name !== "AbortError")
                toast.error(translateUI("공유하지 못했어요."));
        }
    };
    return (<BottomSheet open={open} onOpenChange={onOpenChange} title={translateUI("정산하기")} description={translateUI("잔액을 기준으로 송금 경로를 정리했어요")}>
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-ink-muted"><span>{translateUI("송금 완료는 실제 송금 후 기록해 주세요.")}</span><Link href={`/trips/${trip.id}/more/settings#payment`} className="shrink-0 font-semibold text-primary">{translateUI("송금 앱 설정")}</Link></div>
        {displayCurrency!=="KRW"&&<p className="text-xs text-ink-muted">{translateUI("표시는 선택 통화, 송금과 완료 기록은 원화 기준이에요.")}</p>}
        {translateUI(!online && <p className="text-sm text-ink-muted">{translateUI("온라인에 연결하면 송금을 기록할 수 있어요.")}</p>)}
        {translateUI(!transfers.length ? (<EmptyState icon={<Check />} title={translateUI("모두 정산됐어요")} description={translateUI("남은 송금이 없어요.")}/>) : (transfers.map((t) => {
            const key = `${t.from}:${t.to}`;
            const involved = me.id === t.from || me.id === t.to;
            const to = memberById(t.to);
            const kakao = kakaoPayLink(to?.profile?.kakaopay_code);
            // 일부 정산 금액: 1원 이상, 남은 금액 이하
            const paymentAmount = Number(amounts[key] ?? t.amount);
            const validPayment = Number.isSafeInteger(Math.round(paymentAmount)) && paymentAmount >= 1 && paymentAmount <= t.amount;
            return (<div key={key} className="border-b border-border py-4 first:pt-0">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <span className="truncate">{translateUI(memberName(t.from))}</span>
                  <ArrowRight className="h-4 w-4 shrink-0"/>
                  <span className="truncate">{translateUI(memberName(t.to))}</span>
                </p>
                <p className="mt-2 text-2xl font-bold tabular">{translateUI(money(t.amount))}</p>
                {involved&&<div className="mt-3 flex items-center gap-2">
                  {t.from===me.id&&to?.profile?.toss_id&&validPayment&&<Button asChild className="flex-1 bg-[#0064ff] hover:bg-[#0064ff]/90"><a href={tossLink(to.profile.toss_id,paymentAmount)} rel="noreferrer">{translateUI("토스로 보내기")}</a></Button>}
                  {t.from===me.id&&kakao&&validPayment&&<Button asChild className="flex-1 bg-[#ffeb00] text-[#191919] hover:bg-[#ffeb00]/90"><a href={kakao} rel="noreferrer" onClick={()=>{
                    // 링크 이동은 그대로 두고(탭 안에서 바로 열려야 함) 금액만 함께 복사
                    void copyAmount(paymentAmount).then(ok=>ok?toast.success(translateUI("금액 {0}원을 복사했어요. 카카오페이에서 붙여 넣어 주세요.").replace("{0}",Math.round(paymentAmount).toLocaleString("ko-KR"))):toast.error(translateUI("금액을 복사하지 못했어요. 송금 앱에서 직접 입력해 주세요.")));
                  }}>{translateUI("카카오페이로 보내기")}</a></Button>}
                  <Button variant={t.from===me.id?"soft":"default"} className="flex-1" disabled={!!busy||!online} onClick={()=>markDone(t)}>{translateUI(busy===key?"기록 중…":t.from===me.id?"완료 기록":"받았어요")}</Button>
                </div>}
                {t.from===me.id&&!validPayment&&<p role="alert" className="mt-2 text-xs text-danger">{translateUI("송금액은 1원 이상, 남은 금액 이하로 입력해 주세요.")}</p>}
                {t.from===me.id&&!to?.profile?.toss_id&&!kakao&&<p className="mt-2 text-xs text-ink-muted">{translateUI("받는 멤버가 송금 앱을 연결하면 바로 송금할 수 있어요.")}</p>}
                {involved&&<details className="mt-1"><summary className="min-h-11 cursor-pointer py-3 text-xs text-ink-muted">{translateUI("일부 금액만 정산")}</summary><label className="flex items-center justify-between gap-3 text-sm">{translateUI("실제 송금액")}<Input aria-label={translateUI("실제 송금액")} className="w-36 text-right tabular" inputMode="numeric" value={amounts[key]??String(t.amount)} onChange={e=>setAmounts(p=>({...p,[key]:e.target.value.replace(/[^0-9]/g,"")}))}/>{translateUI("원")}</label></details>}
              </div>);
        })))}
        <Button variant="outline" className="w-full" onClick={share}>
          <Share2 />{translateUI("정산 결과 공유")}</Button>

        {translateUI(history.data.length > 0 && (<details>
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">{translateUI("송금 기록")}</summary>
            <ul className="divide-y divide-border">
              {translateUI(history.data.map((s) => (<li key={s.id} className="py-3">
                  <p className="text-sm">
                    {translateUI(memberName(s.from_user))} → {translateUI(memberName(s.to_user))} · {translateUI(money(s.amount_krw))}
                  </p>
                  <p className="text-xs text-ink-muted">{translateUI(new Date(s.created_at).toLocaleDateString("ko-KR"))}</p>
                  {translateUI((s.from_user === me.id || s.to_user === me.id) && (<Button variant="ghost" size="sm" disabled={!!busy || !online} onClick={() => undo(s.id)}>{translateUI("완료 기록 취소")}</Button>))}
                </li>)))}
            </ul>
          </details>))}
      </div>
    </BottomSheet>);
}
