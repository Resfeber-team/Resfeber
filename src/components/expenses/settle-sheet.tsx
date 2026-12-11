"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Check, Copy, ExternalLink, Pencil, Share2 } from "@/components/icons";
import { UserAvatar } from "@/components/user-avatar";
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
import { TOSS_FX_CURRENCIES, copyAmount, formatPhone, fxCurrencyName, isMobile, maskAccount, openPaymentApp } from "@/lib/payment-links";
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
    const mine = transfers.filter((t) => t.from === me.id || t.to === me.id);
    const others = transfers.filter((t) => t.from !== me.id && t.to !== me.id);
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
        if (!window.confirm(translateUI(`${memberName(t.from)}님에게서 ${formatMoney(amount, "KRW")}을 받았나요? 받은 걸로 기록하면 정산에서 빠져요.`)))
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
            toast.success(translateUI("받은 걸로 기록했어요."));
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
      <div className="space-y-5">
        {translateUI(!online && <p role="status" className="rounded-xl bg-fill px-3 py-2.5 text-sm text-ink-muted">{translateUI("온라인에 연결하면 송금을 기록할 수 있어요.")}</p>)}
        {translateUI(!transfers.length ? (<EmptyState icon={<Check />} title={translateUI("모두 정산됐어요")} description={translateUI("남은 송금이 없어요.")}/>) : (<>
            {mine.length > 0 && (<section className="space-y-3">
                {mine.map((t) => {
                    const key = `${t.from}:${t.to}`;
                    return (<TransferCard key={key} transfer={t} money={money} amount={amountOf(t)} editing={editing === key} onEdit={(on) => setEditing(on ? key : null)} onAmount={(v) => setAmounts((p) => ({ ...p, [key]: v }))} busy={busy === key} disabled={!!busy || !online} onDone={(v) => markDone(t, v)}/>);
                })}
              </section>)}
            {others.length > 0 && (<section>
                <h3 className="mb-1 text-xs font-bold text-ink-muted">{translateUI(mine.length ? "다른 멤버 정산" : "멤버 간 정산")}</h3>
                <ul className="divide-y divide-border/70">
                  {others.map((t) => (<li key={`${t.from}:${t.to}`} className="flex min-h-12 items-center gap-2 text-sm">
                      <span className="min-w-0 truncate font-medium">{translateUI(memberName(t.from))}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-subtle"/>
                      <span className="min-w-0 truncate font-medium">{translateUI(memberName(t.to))}</span>
                      <span className="ml-auto shrink-0 font-semibold tabular">{translateUI(money(t.amount))}</span>
                    </li>))}
                </ul>
              </section>)}
          </>))}
        <div className="flex items-center justify-between gap-3 rounded-xl bg-fill px-3 py-2.5 text-xs text-ink-muted">
          <span>{translateUI(displayCurrency !== "KRW" ? "송금과 완료 기록은 원화 기준이에요." : "받는 사람이 입금을 확인하면 정산이 끝나요.")}</span>
          <Link href={`/trips/${trip.id}/more/settings#payment`} className="shrink-0 font-semibold text-primary">{translateUI("내 송금 앱 등록")}</Link>
        </div>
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
    const { me, trip, memberById, memberName } = useTrip();
    const { convert } = useExchangeRates();
    const sender = t.from === me.id;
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
    // 여행지 통화(엔화 등)로 외화통장끼리 보내기: 받는 사람이 등록한 것만
    const fxCurrency = (TOSS_FX_CURRENCIES as readonly string[]).includes(trip.currency) ? trip.currency : null;
    const fxAmount = fxCurrency && valid ? convert(amount, "KRW", fxCurrency) : NaN;
    const fxReady = sender && fxCurrency && Number.isFinite(fxAmount) && fxAmount > 0;
    const fxLabel = fxReady ? `≈ ${formatMoney(fxAmount, fxCurrency)}` : "";
    const tossFxPhone = fxReady ? to?.profile?.tossbank_fx_phone ?? null : null;
    const kbFxAccount = fxReady ? to?.profile?.kb_fx_account ?? null : null;
    const copyText = (text: string, done: string) => {
        void navigator.clipboard.writeText(text).then(() => toast.success(translateUI(done), { duration: 6000 }), () => toast.error(translateUI("복사하지 못했어요.")));
    };
    const other = sender ? t.to : t.from;
    const otherMember = memberById(other);
    const hasMethod = Boolean(toss || kakao || tossFxPhone || kbFxAccount);
    return (<div className="rounded-3xl bg-white p-4 shadow-card ring-1 ring-border/60">
      <div className="flex items-center gap-3">
        <UserAvatar id={other} name={otherMember?.profile?.display_name} src={otherMember?.profile?.avatar_url} size={40}/>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{translateUI(sender ? `${memberName(t.to)}님에게 보내기` : `${memberName(t.from)}님에게 받기`)}</p>
          <p className="truncate text-xs text-ink-muted tabular">{translateUI(partial ? `남은 ${won(t.amount)} 중 일부 · 이후 ${won(t.amount - amount)} 남아요` : `남은 금액 ${money(t.amount)}`)}</p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className={cn("min-w-0 truncate text-[32px] font-extrabold leading-none tracking-tight tabular", valid ? "text-ink" : "text-danger")} aria-live="polite">{won(Math.max(0, amount))}</p>
        <button type="button" onClick={() => onEdit(!editing)} aria-expanded={editing} className={cn("flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-bold active:scale-95", editing ? "bg-ink text-white" : "bg-fill text-ink")}>
          {editing ? <Check className="h-4 w-4"/> : <Pencil className="h-4 w-4"/>}
          {translateUI(editing ? "완료" : "금액 수정")}
        </button>
      </div>
      {!valid && <p role="alert" className="mt-1.5 text-xs font-medium text-danger">{translateUI(amount > t.amount ? `남은 금액(${won(t.amount)})보다 많이 보낼 수 없어요.` : "송금액을 1원 이상 입력해 주세요.")}</p>}

      {editing && (<div className="mt-3 rounded-2xl bg-fill/70 p-2">
          <div className="mb-1.5 grid grid-cols-3 gap-1.5">
            {([["전액", t.amount], ["절반", Math.floor(t.amount / 2)], ["지우기", 0]] as const).map(([label, v]) => (<button key={label} type="button" disabled={label === "절반" && v < 1} onClick={() => onAmount(v ? String(v) : "")} className="h-9 rounded-xl bg-white text-xs font-bold text-ink shadow-sm active:scale-95 disabled:opacity-40">{translateUI(label)}</button>))}
          </div>
          <AmountKeypad decimals={0} onKey={(k) => onAmount(applyKey(amount ? String(amount) : "", k, 0))}/>
        </div>)}

      {sender ? (<div className="mt-4">
          <p className="mb-1.5 px-1 text-xs font-bold text-ink-muted">{translateUI("보내는 방법")}</p>
          {hasMethod ? (<ul className={cn("divide-y divide-border/70 overflow-hidden rounded-2xl bg-fill/60 ring-1 ring-border/50", !valid && "pointer-events-none opacity-40")}>
              {tossFxPhone && fxCurrency && (<MethodRow logo="toss-fx" title={`토스뱅크 외화통장 · ${fxCurrencyName(fxCurrency)}`} detail={`${fxLabel} · ${formatPhone(tossFxPhone)}`} cta="토스 열기" onOpen={() => {
                    // 탭 이벤트 안에서 바로 복사·앱 열기를 해야 iOS가 막지 않는다
                    // 토스에서 엔화를 고르면 받는 곳 입력이 먼저 나오므로 번호를 복사해 두고, 금액은 안내로 보여 준다
                    copyText(tossFxPhone, `받는 번호를 복사했어요. 토스에서 ${fxCurrencyName(fxCurrency)} → 연락처에 붙여 넣고, 금액은 ${formatMoney(fxAmount, fxCurrency)}를 입력해 주세요.`);
                    openPaymentApp("toss");
                }}/>)}
              {kbFxAccount && fxCurrency && (<MethodRow logo="kb" title={`KB 외화통장 · ${fxCurrencyName(fxCurrency)}`} detail={`${fxLabel} · KB ${kbFxAccount}`} cta="KB 열기" onOpen={() => {
                    copyText(kbFxAccount, `받는 계좌를 복사했어요. KB스타뱅킹 외화이체에서 계좌에 붙여 넣고, 금액은 ${formatMoney(fxAmount, fxCurrency)}를 입력해 주세요.`);
                    openPaymentApp("kb");
                }}/>)}
              {toss && (mobile ? (<MethodRow logo="toss" title="토스" detail={`${won(amount)} · ${toss.bank} ${maskAccount(toss.account)}`} href={valid ? tossLink(toss.bank, toss.account, amount) : undefined} onOpen={() => copy("토스 송금 화면에 {0}이 채워져 있어요. 받는 사람을 꼭 확인해 주세요.")}/>) : (<MethodRow logo="toss" title="토스 계좌" detail={`${toss.bank} ${maskAccount(toss.account)}`} onOpen={() => copyText(`${toss.bank} ${toss.account}`, "계좌번호를 복사했어요.")} action="copy"/>))}
              {kakao && (<MethodRow logo="kakao" title="카카오페이" detail={won(amount)} href={valid ? kakaoPayLink(kakao, amount) ?? kakao : undefined} newTab onOpen={() => copy("카카오페이를 새 창으로 열었어요. 금액이 비어 있으면 {0}을 붙여 넣어 주세요.")}/>)}
            </ul>) : (<div className="flex items-center justify-between gap-2 rounded-2xl bg-fill px-3 py-3 text-xs text-ink-muted">
              <span>{translateUI(`${memberName(t.to)}님이 아직 송금 수단을 등록하지 않았어요.`)}</span>
              <button type="button" disabled={!valid} onClick={() => copy()} className="flex shrink-0 items-center gap-1 font-bold text-primary disabled:opacity-40"><Copy className="h-3.5 w-3.5"/>{translateUI("금액 복사")}</button>
            </div>)}
          <p className="mt-2.5 flex items-start gap-1.5 px-1 text-[11.5px] leading-relaxed text-ink-subtle">
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0"/>
            {translateUI(`보내고 나면 ${memberName(t.to)}님이 받은 걸 확인해서 정산을 마쳐요.`)}
          </p>
        </div>) : (<div className="mt-4">
          <Button size="lg" className="w-full" disabled={disabled || !valid} onClick={() => onDone(amount)}>
            <Check />
            {translateUI(busy ? "기록 중…" : `${won(Math.max(0, amount))} 받았어요`)}
          </Button>
          <p className="mt-2 px-1 text-center text-[11.5px] text-ink-subtle">{translateUI("입금을 확인한 뒤 눌러 주세요. 일부만 받았으면 금액을 고쳐서 눌러요.")}</p>
        </div>)}
    </div>);
}

const LOGOS = {
    toss: { bg: "bg-[#0064ff]", fg: "text-white", text: "toss" },
    "toss-fx": { bg: "bg-[#0064ff]", fg: "text-white", text: "¥$" },
    kb: { bg: "bg-[#ffbc00]", fg: "text-[#3e3a39]", text: "KB" },
    kakao: { bg: "bg-[#ffeb00]", fg: "text-[#191919]", text: "pay" },
} as const;
/** 보내는 방법 한 줄: 누르면 송금 앱을 열고(또는 복사), 오른쪽 작은 버튼으로 받는 번호·계좌를 복사 */
function MethodRow({ logo, title, detail, href, newTab, onOpen, onCopy, copyLabel, cta, action = "open" }: {
    logo: keyof typeof LOGOS;
    /** 오른쪽에 앱 색 버튼으로 보일 문구 (예: "토스 열기"). 줄 전체도 같은 동작 */
    cta?: string;
    title: string;
    detail: string;
    href?: string;
    newTab?: boolean;
    onOpen: () => void;
    onCopy?: () => void;
    copyLabel?: string;
    action?: "open" | "copy";
}) {
    const translateUI = useTranslation();
    const l = LOGOS[logo];
    const body = (<>
      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold", l.bg, l.fg)} aria-hidden>{l.text}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14.5px] font-bold text-ink">{translateUI(title)}</span>
        <span className="block truncate text-xs text-ink-muted tabular">{translateUI(detail)}</span>
      </span>
      {cta ? (<span className={cn("flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-bold", l.bg, l.fg)}>
          {translateUI(cta)}
          <ExternalLink className="h-3.5 w-3.5 opacity-80"/>
        </span>) : action === "copy" ? <Copy className="h-4 w-4 shrink-0 text-ink-subtle"/> : <ExternalLink className="h-4 w-4 shrink-0 text-ink-subtle"/>}
    </>);
    const rowClass = "flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 pr-2 text-left active:bg-black/[0.03]";
    return (<li className="flex items-center">
      {href ? (<a href={href} target={newTab ? "_blank" : undefined} rel={newTab ? "noopener noreferrer" : undefined} onClick={onOpen} className={rowClass}>{body}</a>) : (<button type="button" onClick={onOpen} className={rowClass}>{body}</button>)}
      {onCopy && (<button type="button" onClick={onCopy} aria-label={translateUI(copyLabel ?? "복사")} className="mr-2 flex h-9 shrink-0 items-center gap-1 rounded-full bg-white px-2.5 text-[11.5px] font-bold text-ink ring-1 ring-border/70 active:scale-95">
          <Copy className="h-3.5 w-3.5"/>{translateUI(copyLabel ?? "복사")}
        </button>)}
    </li>);
}
