"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useState } from "react";
import { toast } from "sonner";
import { Card, ErrorState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BottomSheet } from "@/components/ui/sheet";
import { Input, Label, Select } from "@/components/ui/input";
import { useTrip } from "@/components/trip/trip-provider";
import { useLiveQuery, unwrap } from "@/hooks/use-live-query";
import { useExchangeRates } from "@/hooks/use-exchange-rates";
import { useOnline } from "@/hooks/use-online";
import { createClient } from "@/lib/supabase/client";
import { CURRENCIES, formatMoney } from "@/lib/constants";
import { todayISO } from "@/lib/date";
import { Plus, Wallet } from "@/components/icons";
type Budget = {
    trip_id: string;
    amount: number;
    currency: string;
};
type Contribution = {
    id: string;
    paid_by: string;
    payer_name: string;
    amount: number;
    currency: string;
    paid_at: string;
    note: string | null;
    created_by: string;
};
export function SharedBudget() {
    const translateUI = useTranslation();
    const { trip, me, members, memberName, displayCurrency, isOwner } = useTrip();
    const { convert } = useExchangeRates();
    const online = useOnline();
    const budget = useLiveQuery<Budget | null>(`budget:${trip.id}`, async () => { const { data, error } = await createClient().from("trip_budgets").select("*").eq("trip_id", trip.id).maybeSingle(); if (error)
        throw error; return data; }, [{ table: "trip_budgets", filter: `trip_id=eq.${trip.id}` }], null);
    const rows = useLiveQuery<Contribution[]>(`contributions:${trip.id}`, () => unwrap(createClient().from("budget_contributions").select("*").eq("trip_id", trip.id).order("paid_at", { ascending: false }).order("created_at", { ascending: false })), [{ table: "budget_contributions", filter: `trip_id=eq.${trip.id}` }], []);
    const [mode, setMode] = useState<"budget" | "contribution" | null>(null);
    const [amount, setAmount] = useState("");
    const [currency, setCurrency] = useState(trip.currency);
    const [payer, setPayer] = useState(me.id);
    const [date, setDate] = useState(todayISO());
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const open = (next: "budget" | "contribution") => { setAmount(next === "budget" && budget.data ? String(budget.data.amount) : ""); setCurrency(budget.data?.currency ?? trip.currency); setPayer(me.id); setDate(todayISO()); setNote(""); setMode(next); };
    const sum = rows.data.reduce((s, r) => { const v = convert(Number(r.amount), r.currency, displayCurrency); return s + (Number.isFinite(v) ? v : 0); }, 0);
    const missing = rows.data.some(r => !Number.isFinite(convert(Number(r.amount), r.currency, displayCurrency)));
    const target = budget.data ? convert(Number(budget.data.amount), budget.data.currency, displayCurrency) : null;
    const save = async () => { const value = Number(amount); if (!online || busy)
        return; if (!Number.isFinite(value) || value <= 0 || value > 1e12)
        return void toast.error(translateUI("올바른 금액을 입력해 주세요.")); if (mode === "contribution" && !/^\d{4}-\d{2}-\d{2}$/.test(date))
        return void toast.error(translateUI("납입 날짜를 입력해 주세요.")); setBusy(true); try {
        const db = createClient();
        const { error } = mode === "budget" ? await db.from("trip_budgets").upsert({ trip_id: trip.id, amount: value, currency, updated_by: me.id, updated_at: new Date().toISOString() }) : await db.from("budget_contributions").insert({ trip_id: trip.id, paid_by: payer, payer_name: members.find(m => m.user_id === payer)?.profile?.display_name ?? "여행 멤버", amount: value, currency, paid_at: date, note: note.trim() || null, created_by: me.id });
        if (error)
            throw error;
        await Promise.all([budget.refresh(), rows.refresh()]);
        setMode(null);
        toast.success(translateUI("공동 예산을 기록했어요."));
    }
    catch {
        toast.error(translateUI("저장하지 못했어요. 다시 시도해 주세요."));
    }
    finally {
        setBusy(false);
    } };
    const remove = async (id: string) => { if (!online || !window.confirm(translateUI("이 납입 기록을 삭제할까요? 실제 송금은 취소되지 않아요.")))
        return; const { error } = await createClient().from("budget_contributions").delete().eq("id", id); if (error)
        toast.error(translateUI("삭제하지 못했어요."));
    else
        rows.setData(p => p.filter(r => r.id !== id)); };
    return <><Card className="mt-4"><div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-bold"><Wallet className="h-5 w-5 text-primary"/>{translateUI("공동 예산")}</h2><Button size="sm" variant="ghost" disabled={!online} onClick={() => open("budget")}>{translateUI(budget.data ? "예산 수정" : "예산 등록")}</Button></div>{translateUI(Boolean(budget.error || rows.error) && <ErrorState onRetry={() => { budget.refresh(); rows.refresh(); }}/>)}<div className="mt-3 grid grid-cols-2 gap-3"><div><p className="text-xs text-ink-muted">{translateUI("목표 예산")}</p><p className="mt-1 font-bold tabular">{translateUI(budget.data ? target != null && Number.isFinite(target) ? formatMoney(target, displayCurrency) : formatMoney(Number(budget.data.amount), budget.data.currency) : "미등록")}</p></div><div><p className="text-xs text-ink-muted">{translateUI("모인 금액")}</p><p className="mt-1 font-bold tabular">{translateUI(missing ? "환율 확인 필요" : formatMoney(sum, displayCurrency))}</p></div></div>{translateUI(target != null && target > 0 && !missing && <div role="progressbar" aria-label={translateUI("공동 예산 납입률")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(sum / target * 100))} className="mt-3 h-2 overflow-hidden rounded-full bg-fill"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, sum / target * 100)}%` }}/></div>)}<p className="mt-2 text-xs text-ink-muted">{translateUI("모인 금액은 납입 기록의 합계이며 여행 지출과 별도로 관리해요.")}</p><Button variant="soft" className="mt-3 w-full" disabled={!online} onClick={() => open("contribution")}><Plus />{translateUI("누가 얼마 냈는지 기록")}</Button><details className="mt-3"><summary className="min-h-11 cursor-pointer text-sm font-semibold">{translateUI("납입 내역 · ")}{translateUI(rows.data.length)}{translateUI("건")}</summary>{translateUI(!rows.data.length ? <p className="py-3 text-sm text-ink-muted">{translateUI("아직 납입 기록이 없어요.")}</p> : rows.data.map(r => <div key={r.id} className="border-t border-border py-3"><div className="flex justify-between gap-3 text-sm"><strong className="truncate">{translateUI(members.some(m => m.user_id === r.paid_by) ? memberName(r.paid_by) : r.payer_name)}</strong><span className="shrink-0 font-semibold tabular">{translateUI(formatMoney(Number(r.amount), r.currency))}</span></div><p className="mt-1 text-xs text-ink-muted">{translateUI(r.paid_at)}{translateUI(r.note ? ` · ${r.note}` : "")}</p>{translateUI((r.created_by === me.id || isOwner) && <Button size="sm" variant="ghost" disabled={!online} onClick={() => remove(r.id)}>{translateUI("기록 삭제")}</Button>)}</div>))}</details></Card><BottomSheet open={mode !== null} onOpenChange={v => { if (!v && !busy)
        setMode(null); }} title={translateUI(mode === "budget" ? "목표 공동 예산" : "공동 예산 납입 기록")} footer={<Button className="w-full" disabled={busy || !online} onClick={save}>{translateUI(busy ? "저장 중…" : "기록 저장")}</Button>}><div className="space-y-4"><div><Label>{translateUI("금액 · 통화")}</Label><div className="flex gap-2"><Input aria-label={translateUI("공동 예산 금액")} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}/><Select className="w-28" aria-label={translateUI("공동 예산 통화")} value={currency} onChange={e => setCurrency(e.target.value)}>{translateUI(CURRENCIES.map(c => <option key={c.code} value={c.code}>{translateUI(c.code)}</option>))}</Select></div></div>{translateUI(mode === "contribution" && <><div><Label htmlFor="budget-payer">{translateUI("돈을 낸 멤버")}</Label><Select id="budget-payer" value={payer} onChange={e => setPayer(e.target.value)}>{translateUI(members.map(m => <option key={m.user_id} value={m.user_id}>{translateUI(memberName(m.user_id))}</option>))}</Select></div><div><Label htmlFor="budget-date">{translateUI("납입 날짜")}</Label><Input id="budget-date" type="date" value={date} onChange={e => setDate(e.target.value)}/></div><div><Label htmlFor="budget-note">{translateUI("메모")}</Label><Input id="budget-note" maxLength={200} value={note} onChange={e => setNote(e.target.value)} placeholder={translateUI("예: 여행 공금 입금")}/></div></>)}</div></BottomSheet></>;
}
