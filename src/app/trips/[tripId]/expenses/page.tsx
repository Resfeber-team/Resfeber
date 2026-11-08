"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { ActionBar } from "@/components/layout/action-bar";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Plus, Receipt, Search } from "@/components/icons";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input, Select, Segmented } from "@/components/ui/input";
import { Card, EmptyState, ErrorState, Skeleton } from "@/components/ui/card";
import dynamic from "next/dynamic";
import type { ExpensePreset } from "@/components/expenses/expense-sheet";
const ExpenseSheet=dynamic(()=>import("@/components/expenses/expense-sheet").then(m=>m.ExpenseSheet),{ssr:false});
import { SharedBudget } from "@/components/expenses/shared-budget";
import { ReceiptScanner } from "@/components/expenses/receipt-scanner";
const SettleSheet=dynamic(()=>import("@/components/expenses/settle-sheet").then(m=>m.SettleSheet),{ssr:false});
import { useTrip } from "@/components/trip/trip-provider";
import { useExchangeRates } from "@/hooks/use-exchange-rates";
import { useExpenses, useSettlements } from "@/hooks/use-trip-data";
import { useOnline } from "@/hooks/use-online";
import { CURRENCIES, formatMoney } from "@/lib/constants";
import { computeExpenseStats, filterExpenses, groupByDay, type OwnerFilter } from "@/lib/expenses";
import { insertExpense, updateExpense, deleteExpense } from "@/lib/expense-actions";
import { EXPENSE_CATEGORY_META } from "@/lib/settlement";
import type { Expense, ExpenseCategory } from "@/types/db";
export default function ExpensesPage() {
    const translateUI = useTranslation();
    const { trip, me, members, memberName, displayCurrency, setDisplayCurrency } = useTrip();
    const { convert } = useExchangeRates();
    const money = (krw: number) => { const value = convert(krw, "KRW", displayCurrency); return Number.isFinite(value) ? formatMoney(value, displayCurrency) : formatMoney(Math.round(krw), "KRW"); };
    const query = useExpenses(trip.id);
    const { data: settlements } = useSettlements(trip.id);
    const online = useOnline();
    const [editing, setEditing] = useState<Expense | null>(null);
    const [preset, setPreset] = useState<ExpensePreset | null>(null);
    const [open, setOpen] = useState(false);
    const [settleOpen, setSettleOpen] = useState(false);
    const [view,setView]=useState<"expenses"|"fund"|"insights">("expenses");
    const [owner, setOwner] = useState<OwnerFilter>("all");
    const [category, setCategory] = useState<ExpenseCategory | null>(null);
    const [day, setDay] = useState<string | null>(null);
    const [search, setSearch] = useState("");
    const pending = useRef(new Set<string>());
    const expenses = query.data;
    const stats = useMemo(() => computeExpenseStats({
        expenses,
        settlements,
        memberIds: members.map((m) => m.user_id),
        meId: me.id,
        tripCurrency: trip.currency,
        convert: (a, from) => convert(a, from, "KRW"),
    }), [expenses, settlements, members, me.id, trip.currency, convert]);
    const groups = useMemo(() => groupByDay(filterExpenses(expenses, { owner, category, day, query: search }, me.id, memberName), stats.krwOf), [expenses, owner, category, day, search, me.id, memberName, stats.krwOf]);
    const balance = Math.round(stats.balances.get(me.id) ?? 0);
    const dayTotals = Array.from(stats.byDay).sort(([a], [b]) => a.localeCompare(b));
    const maxDay = Math.max(1, ...dayTotals.map(([, n]) => n));
    const replace = (e: Expense) => query.setData((p) => {
        const value = [e, ...p.filter((x) => x.id !== e.id)];
        return value;
    });
    const removeLocal = (id: string) => query.setData((p) => {
        const value = p.filter((x) => x.id !== id);
        return value;
    });
    const add = () => {
        setEditing(null);
        setPreset(null);
        setOpen(true);
    };
    const remove = async (e: Expense) => {
        if (!online || pending.current.has(e.id))
            return;
        if (!window.confirm(translateUI(`'${e.description || "지출"}'을 삭제할까요?`)))
            return;
        pending.current.add(e.id);
        removeLocal(e.id);
        try {
            const error = await deleteExpense(e.id);
            if (error)
                throw error;
            toast.success(translateUI("지출을 삭제했어요."), translateUI({
                action: {
                    label: translateUI("되돌리기"),
                    onClick: async () => {
                        const error = await insertExpense(e);
                        if (error)
                            toast.error(translateUI("되돌리지 못했어요."));
                        else
                            replace(e);
                    },
                },
            }));
        }
        catch {
            replace(e);
            toast.error(translateUI("삭제하지 못했어요. 다시 시도해 주세요."));
        }
        finally {
            pending.current.delete(e.id);
        }
    };
    const save = async (e: Expense, isNew: boolean) => {
        if (pending.current.has(e.id))
            return;
        pending.current.add(e.id);
        const before = expenses.find((x) => x.id === e.id);
        replace(e);
        try {
            const error = await (isNew ? insertExpense(e) : updateExpense(e));
            if (error)
                throw error;
            void query.refresh();
            toast.success(translateUI(isNew ? "지출을 기록했어요." : "지출을 수정했어요."), translateUI({
                action: {
                    label: translateUI("되돌리기"),
                    onClick: async () => {
                        const error = before ? await updateExpense(before) : await deleteExpense(e.id);
                        if (error)
                            toast.error(translateUI("되돌리지 못했어요."));
                        else if (before)
                            replace(before);
                        else
                            removeLocal(e.id);
                    },
                },
            }));
        }
        catch {
            if (before)
                replace(before);
            else
                removeLocal(e.id);
            setEditing(isNew ? null : e);
            setPreset(isNew
                ? {
                    amount: e.amount,
                    currency: e.currency,
                    description: e.description ?? "",
                    category: e.category,
                    date: e.spent_at,
                    merchant: e.receipt?.merchant,
                    items: e.receipt?.items,
                }
                : null);
            setOpen(true);
            toast.error(translateUI("저장하지 못했어요. 입력 내용을 확인하고 다시 시도해 주세요."));
        }
        finally {
            pending.current.delete(e.id);
        }
    };
    return (<TabPage withAction>
      <PageHeader title={translateUI("지출 · 정산")} right={<Select aria-label={translateUI("정산 표시 통화")} className="h-10 w-24 text-sm" value={displayCurrency} onChange={(e) => setDisplayCurrency(e.target.value)}>{translateUI(CURRENCIES.map(c => <option key={c.code} value={c.code}>{translateUI(c.code)}</option>))}</Select>}/>
      {translateUI(!online && (<p role="status" className="mb-3 rounded-xl bg-fill p-3 text-sm">{translateUI("오프라인이에요. 저장된 기록을 볼 수 있고, 연결되면 수정할 수 있어요.")}</p>))}
      {translateUI(Boolean(query.error) && <ErrorState onRetry={() => query.refresh()}/>)}
      {query.loading && !expenses.length ? (<div className="space-y-3">
          <Skeleton className="h-40"/>
          <Skeleton className="h-20"/>
          <Skeleton className="h-48"/>
        </div>) : (<>
          <Card className="p-5">
            <p className="text-xs font-medium text-ink-muted">{translateUI("여행 총지출")}</p>
            <p className="mt-1 text-[32px] font-bold tracking-tight tabular">{money(stats.totalKrw)}</p>
            {(expenses.length>0||settlements.length>0)&&<div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4"><div><p className="text-xs text-ink-muted">{translateUI(balance>0?"내가 받을 돈":balance<0?"내가 보낼 돈":"남은 정산")}</p><p className="mt-1 text-lg font-semibold tabular">{money(Math.abs(balance))}</p></div><Button onClick={()=>setSettleOpen(true)}>{translateUI(balance<0?"송금하기":balance>0?"정산 확인":"정산 내역")}</Button></div>}
          </Card>
          <Segmented className="mt-4" value={view} onChange={setView} options={[{value:"expenses",label:translateUI("지출 내역")},{value:"fund",label:translateUI("공동 예산")},{value:"insights",label:translateUI("지출 분석")}]} />
          {view==="fund"&&<div className="mt-4"><SharedBudget/></div>}
          {view==="insights"&&<>
          {!expenses.length&&<p className="py-10 text-center text-sm text-ink-muted">{translateUI("지출을 기록하면 분석을 보여드려요.")}</p>}
          {translateUI(dayTotals.length > 0 && (<section className="mt-5">
              <div className="mb-2 flex justify-between">
                <h2 className="text-sm font-semibold">{translateUI("날짜별 지출")}</h2>
                {translateUI(day && (<button type="button" className="min-h-11 text-xs text-primary" onClick={() => setDay(null)}>{translateUI("날짜 필터 해제")}</button>))}
              </div>
              <div className="no-scrollbar flex gap-2 overflow-x-auto rounded-2xl bg-white p-3">
                {translateUI(dayTotals.map(([d, n]) => (<button type="button" key={d} aria-pressed={day === d} aria-label={translateUI(`${d} ${money(n)} 지출 보기`)} onClick={() => setDay(day === d ? null : d)} className="flex min-w-16 flex-col items-center justify-end gap-2">
                    <span className="text-[10px] tabular">{translateUI(money(n))}</span>
                    <span className={`w-7 rounded-t-md ${day === d ? "bg-primary" : "bg-primary/30"}`} style={{ height: Math.max(4, (n / maxDay) * 64) }}/>
                    <span className="text-xs">{translateUI(d.slice(5))}</span>
                  </button>)))}
              </div>
            </section>))}
          {translateUI(expenses.length > 0 && (<details open className="mt-4 rounded-2xl bg-white p-4">
              <summary className="min-h-11 cursor-pointer text-sm font-semibold">{translateUI("카테고리 · 멤버별 지출")}</summary>
              <div className="mt-2 space-y-2">
                {translateUI(stats.byCategory.map(({ category: c, krw }) => (<p key={c} className="flex justify-between text-sm">
                    <span>{translateUI(EXPENSE_CATEGORY_META[c].label)}</span>
                    <span className="tabular">{translateUI(money(krw))}</span>
                  </p>)))}
                <div className="border-t border-border pt-2">
                  {translateUI(stats.perPerson.map((p) => (<p key={p.id} className="flex justify-between gap-2 py-1 text-xs">
                      <span className="truncate">{translateUI(memberName(p.id))}</span>
                      <span>{translateUI("결제")}{translateUI(money(p.paid))}{translateUI(" · 부담 ")}{translateUI(money(p.share))}
                      </span>
                    </p>)))}
                </div>
              </div>
            </details>))}
          </>}
          {view==="expenses"&&<section className="mt-5 space-y-3">
            {expenses.length>0&&<>
            <Segmented value={owner} onChange={setOwner} options={[
                { value: "all", label: "전체" },
                { value: "paid", label: "내가 낸 것" },
                { value: "involved", label: "나와 관련" },
            ]}/>
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="absolute left-3 top-3.5 h-4 w-4 text-ink-muted"/>
                <Input className="pl-9" aria-label={translateUI("지출 검색")} placeholder={translateUI("내용 · 결제자 검색")} value={search} onChange={(e) => setSearch(e.target.value)}/>
              </div>
              <Select aria-label={translateUI("카테고리 필터")} className="w-28" value={category ?? ""} onChange={(e) => setCategory((e.target.value || null) as ExpenseCategory | null)}>
                <option value="">{translateUI("모든 분류")}</option>
                {translateUI(Object.entries(EXPENSE_CATEGORY_META).map(([c, meta]) => (<option key={c} value={c}>
                    {translateUI(meta.label)}
                  </option>)))}
              </Select>
            </div>
            </>}
            {!expenses.length ? (<Card>
                <EmptyState icon={<Receipt />} title={translateUI("함께 쓴 돈, 바로 나눠요")} description={translateUI("금액만 입력하면 모두에게 1/N로 나눠요. 영수증으로도 기록할 수 있어요.")}/>
              </Card>) : !groups.length ? (<EmptyState title={translateUI("조건에 맞는 지출이 없어요")} action={<Button variant="soft" onClick={() => {
                        setOwner("all");
                        setCategory(null);
                        setDay(null);
                        setSearch("");
                    }}>{translateUI("필터 초기화")}</Button>}/>) : (groups.map((g) => (<div key={g.day}>
                  <h3 className="sticky top-0 z-10 flex justify-between bg-background py-2 text-xs font-semibold text-ink-muted">
                    <span>{translateUI(g.day)}</span>
                    <span>{translateUI(money(g.totalKrw))}</span>
                  </h3>
                  <ul className="divide-y divide-border overflow-hidden rounded-2xl bg-white">
                    {g.items.map((e) => (<li key={e.id} className="flex items-center gap-2 px-3" style={{
                        contentVisibility: "auto",
                        containIntrinsicSize: "80px",
                    }}>
                        <button type="button" className="flex min-h-20 min-w-0 flex-1 items-center justify-between gap-3 py-3 text-left" onClick={() => {
                        setEditing(e);
                        setPreset(null);
                        setOpen(true);
                    }}>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold">{e.description || EXPENSE_CATEGORY_META[e.category].label}</span>
                            <span className="text-xs text-ink-muted">
                              {translateUI(memberName(e.paid_by))}{translateUI(" 결제 · ")}{translateUI(e.expense_splits?.length ?? 0)}{translateUI("명 · ")}{translateUI(EXPENSE_CATEGORY_META[e.category].label)}
                            </span>
                          </span>
                          <span className="shrink-0 text-right">
                            <span className="block text-sm font-bold tabular">{translateUI(formatMoney(e.amount, e.currency))}</span>
                            <span className="text-xs text-ink-muted">{translateUI(money(stats.krwOf.get(e.id) ?? 0))}</span>
                          </span>
                        </button>
                      </li>))}
                  </ul>
                </div>)))}
          </section>}
        </>)}
      {view==="expenses"&&<ActionBar className="border-t border-border bg-white py-3">
        <ReceiptScanner onResult={(p) => {
            setEditing(null);
            setPreset(p);
            setOpen(true);
        }}/>
        <Button className="flex-1" onClick={add} disabled={!online}>
          <Plus />{translateUI("지출 기록")}</Button>
      </ActionBar>}
      {open&&<ExpenseSheet open={open} onOpenChange={setOpen} expense={editing} preset={preset} defaultDay={day} onSubmit={save} onDelete={remove}/>}
      {settleOpen&&<SettleSheet open={settleOpen} onOpenChange={setSettleOpen} transfers={stats.transfers}/>}
    </TabPage>);
}
