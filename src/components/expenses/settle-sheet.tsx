"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Check, Copy, Pencil, Share2 } from "@/components/icons";
import { AmountKeypad, applyKey } from "@/components/expenses/amount-keypad";
import { cn } from "@/lib/utils";
import { BottomSheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useExchangeRates } from "@/hooks/use-exchange-rates";
import Link from "next/link";
import { EmptyState } from "@/components/ui/card";
import { useTrip } from "@/components/trip/trip-provider";
import { useExpenses, useSettlements } from "@/hooks/use-trip-data";
import { useOnline } from "@/hooks/use-online";
import { formatMoney } from "@/lib/constants";
import { kakaoPayLink, tossLink, type Transfer } from "@/lib/settlement";
import { copyAmount, isMobile, maskAccount } from "@/lib/payment-links";
import { insertSettlement, deleteSettlement } from "@/lib/expense-actions";
export function SettleSheet({ open, onOpenChange, transfers }: {
    open: boolean;
    onOpenChange: (o: boolean) => void;
    transfers: Transfer[];
}) {
    const translateUI = useTranslation();
    const { trip, me, memberName, displayCurrency } = useTrip();
    const { convert } = useExchangeRates();
    const money = (krw: number) => { const value = convert(krw, "KRW", displayCurrency); return Number.isFinite(value) ? formatMoney(value, displayCurrency) : formatMoney(krw, "KRW"); };
    const { data: expenses } = useExpenses(trip.id);
    const history = useSettlements(trip.id);
    const online = useOnline();
    const [busy, setBusy] = useState<string | null>(null);
    const pending = useRef(false);
    // 송금액(원 단위 정수 문자열). 없으면 남은 금액 전액
    const [amounts, setAmounts] = useState<Record<string, string>>({});
    const [editing, setEditing] = useState<string | null>(null);
    const amountOf = (t: Transfer) => {
        const raw = amounts[`${t.from}:${t.to}`];
        return raw == null ? t.amount : raw === "" ? 0 : Number(raw);
    };
    const markDone = async (t: Transfer, amount: number) => {
        if (pending.current || !online)
            return;
        const key = `${t.from}:${t.to}`;
        if (!validAmount(amount, t.amount))
            return void toast.error(translateUI("송금액은 1원 이상, 남은 금액 이하로 입력해 주세요."));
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
            setEditing(null);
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
            return (<TransferCard key={key} transfer={t} money={money} amount={amountOf(t)} editing={editing === key} onEdit={(on) => setEditing(on ? key : null)} onAmount={(v) => setAmounts((p) => ({ ...p, [key]: v }))} busy={busy === key} disabled={!!busy || !online} onDone={(v) => markDone(t, v)}/>);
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

/** 1원 이상, 남은 금액 이하의 원 단위 정수 */
function validAmount(amount: number, max: number) {
    return Number.isSafeInteger(amount) && amount >= 1 && amount <= max;
}
const won = (v: number) => `${Math.round(v).toLocaleString("ko-KR")}원`;
function TransferCard({ transfer: t, money, amount, editing, onEdit, onAmount, busy, disabled, onDone }: {
    transfer: Transfer;
    money: (krw: number) => string;
    amount: number;
    editing: boolean;
    onEdit: (on: boolean) => void;
    onAmount: (v: string) => void;
    busy: boolean;
    disabled: boolean;
    onDone: (amount: number) => void;
}) {
    const translateUI = useTranslation();
    const { me, memberById, memberName } = useTrip();
    const sender = t.from === me.id;
    const involved = sender || t.to === me.id;
    const to = memberById(t.to);
    const tossBank = to?.profile?.toss_bank;
    const tossAccount = to?.profile?.toss_account;
    const toss = tossBank && tossAccount ? { bank: tossBank, account: tossAccount } : null;
    const mobile = typeof navigator !== "undefined" && isMobile();
    const kakao = kakaoPayLink(to?.profile?.kakaopay_code);
    const valid = validAmount(amount, t.amount);
    const partial = valid && amount < t.amount;
    const copy = (then?: string) => {
        // 탭 이벤트 안에서 바로 복사를 시작해야 iOS가 허용한다
        void copyAmount(amount).then((ok) => ok
            ? toast.success(translateUI(then ?? "금액 {0}을 복사했어요.").replace("{0}", won(amount)), { duration: 6000 })
            : toast.error(translateUI("금액을 복사하지 못했어요. 송금 앱에서 {0}을 직접 입력해 주세요.").replace("{0}", won(amount))));
    };
    return (<div className="rounded-2xl bg-fill/60 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <span className="truncate">{translateUI(memberName(t.from))}</span>
        <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted"/>
        <span className="truncate">{translateUI(memberName(t.to))}</span>
        {!involved && <span className="ml-auto shrink-0 text-xs font-medium text-ink-muted">{translateUI(money(t.amount))}</span>}
      </p>
      {involved && (<>
        <div className="mt-3 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-ink-muted">{translateUI(sender ? "보낼 금액" : "받을 금액")}</p>
            <p className={cn("mt-0.5 truncate text-[28px] font-extrabold tabular tracking-tight", !valid && "text-danger")} aria-live="polite">{valid ? won(amount) : amount > t.amount ? won(amount) : "0원"}</p>
            <p className="text-xs tabular text-ink-muted">{translateUI(partial ? `남은 ${won(t.amount)} 중 일부 · 송금 후 ${won(t.amount - amount)} 남아요` : `남은 금액 전액 · ${money(t.amount)}`)}</p>
          </div>
          <button type="button" onClick={() => onEdit(!editing)} aria-expanded={editing} className={cn("flex h-10 shrink-0 items-center gap-1 rounded-full px-3.5 text-xs font-semibold active:scale-95", editing ? "bg-ink text-white" : "bg-white text-ink shadow-sm ring-1 ring-border")}>
            {editing ? <Check className="h-4 w-4"/> : <Pencil className="h-4 w-4"/>}
            {translateUI(editing ? "확인" : "금액 바꾸기")}
          </button>
        </div>
        {editing && (<div className="mt-3 rounded-2xl bg-white p-2 ring-1 ring-border/70">
          <div className="mb-2 grid grid-cols-3 gap-1.5 px-1 pt-1">
            {[["전액", t.amount], ["절반", Math.floor(t.amount / 2)], ["지우기", 0]].map(([label, v]) => (<button key={label as string} type="button" disabled={label === "절반" && (v as number) < 1} onClick={() => onAmount(v ? String(v) : "")} className="h-9 rounded-lg bg-fill text-xs font-semibold text-ink active:scale-95 disabled:opacity-40">{translateUI(label as string)}</button>))}
          </div>
          <AmountKeypad decimals={0} onKey={(k) => onAmount(applyKey(amount ? String(amount) : "", k, 0))}/>
        </div>)}
        {!valid && <p role="alert" className="mt-2 text-xs font-medium text-danger">{translateUI(amount > t.amount ? `남은 금액(${won(t.amount)})보다 많이 보낼 수 없어요.` : "송금액을 1원 이상 입력해 주세요.")}</p>}
        <div className="mt-3 flex flex-col gap-2">
          {sender && toss && (mobile ? (<Button asChild className={cn("w-full bg-[#0064ff] hover:bg-[#0064ff]/90", !valid && "pointer-events-none opacity-40")}>
            <a href={valid ? tossLink(toss.bank, toss.account, amount) : undefined} aria-disabled={!valid} onClick={() => valid && copy("토스 송금 화면에 {0}이 채워져 있어요. 받는 사람을 꼭 확인해 주세요.")}>{translateUI(`토스로 ${valid ? won(amount) : ""} 보내기`)}</a>
          </Button>) : (<div className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-xs ring-1 ring-border/70">
            <span className="min-w-0 truncate text-ink-muted">{translateUI(`토스 송금은 휴대폰에서 열려요 · ${toss.bank} ${maskAccount(toss.account)}`)}</span>
            <button type="button" onClick={() => void navigator.clipboard.writeText(`${toss.bank} ${toss.account}`).then(() => toast.success(translateUI("계좌번호를 복사했어요.")), () => toast.error(translateUI("복사하지 못했어요.")))} className="flex shrink-0 items-center gap-1 font-semibold text-primary"><Copy className="h-3.5 w-3.5"/>{translateUI("계좌 복사")}</button>
          </div>))}
          {sender && kakao && (<Button asChild className={cn("w-full bg-[#ffeb00] text-[#191919] hover:bg-[#ffeb00]/90", !valid && "pointer-events-none opacity-40")}>
            <a href={valid ? kakao : undefined} aria-disabled={!valid} rel="noreferrer" onClick={() => valid && copy("{0}을 복사했어요. 카카오페이 금액 칸을 길게 눌러 붙여 넣어 주세요.")}>{translateUI(`카카오페이로 ${valid ? won(amount) : ""} 보내기`)}</a>
          </Button>)}
          {sender && kakao && valid && <p className="-mt-1 text-[11px] leading-relaxed text-ink-muted">{translateUI("카카오페이는 링크에 금액을 담을 수 없어서, 누르면 금액이 복사돼요. 송금 화면에서 붙여 넣으면 돼요.")}</p>}
          {sender && !toss && !kakao && (<div className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-xs text-ink-muted ring-1 ring-border/70">
            <span>{translateUI(`${memberName(t.to)}님이 아직 송금 앱을 연결하지 않았어요.`)}</span>
            <button type="button" disabled={!valid} onClick={() => copy()} className="flex shrink-0 items-center gap-1 font-semibold text-primary disabled:opacity-40"><Copy className="h-3.5 w-3.5"/>{translateUI("금액 복사")}</button>
          </div>)}
          <Button variant={sender ? "soft" : "default"} className="w-full" disabled={disabled || !valid} onClick={() => onDone(amount)}>
            {translateUI(busy ? "기록 중…" : sender ? `${valid ? won(amount) : ""} 보냈어요` : `${valid ? won(amount) : ""} 받았어요`)}
          </Button>
        </div>
      </>)}
    </div>);
}
