"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { HandCoins, Plus, Receipt } from "@/components/icons";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/card";
import { ExpenseSheet } from "@/components/expenses/expense-sheet";
import { SettleSheet } from "@/components/expenses/settle-sheet";
import { useTrip } from "@/components/trip/trip-provider";
import { useExchangeRates } from "@/hooks/use-exchange-rates";
import { useExpenses, useSettlements } from "@/hooks/use-trip-data";
import { formatMoney } from "@/lib/constants";
import { computeBalances, EXPENSE_CATEGORY_META, expenseKrw, minimizeTransfers } from "@/lib/settlement";
import type { Expense, ExpenseCategory } from "@/types/db";

export default function ExpensesPage() {
  const { trip, me, members, memberName } = useTrip();
  const { convert } = useExchangeRates();
  const { data: expenses } = useExpenses(trip.id);
  const { data: settlements } = useSettlements(trip.id);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [open, setOpen] = useState(false);
  const [settleOpen, setSettleOpen] = useState(false);

  const conv = (a: number, from: string) => convert(a, from, "KRW");
  const memberIds = members.map((m) => m.user_id);

  const stats = useMemo(() => {
    const totalKrw = expenses.reduce((s, e) => s + expenseKrw(e, conv), 0);
    const totalLocal = expenses.filter((e) => e.currency === trip.currency).reduce((s, e) => s + Number(e.amount), 0);
    const otherCurrencies = expenses.some((e) => e.currency !== trip.currency);
    const myShare = expenses.reduce((s, e) => {
      const splits = e.expense_splits ?? [];
      const total = splits.reduce((a, x) => a + Number(x.amount), 0);
      const mine = splits.find((x) => x.user_id === me.id);
      return mine && total > 0 ? s + (Number(mine.amount) / total) * expenseKrw(e, conv) : s;
    }, 0);
    const byCategory = new Map<ExpenseCategory, number>();
    expenses.forEach((e) => byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + expenseKrw(e, conv)));
    const balances = computeBalances(memberIds, expenses, settlements, conv);
    return { totalKrw, totalLocal, otherCurrencies, myShare, byCategory, balances, transfers: minimizeTransfers(balances) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expenses, settlements, convert, me.id, trip.currency, memberIds.join(",")]);

  const myBalance = Math.round(stats.balances.get(me.id) ?? 0);

  return (
    <TabPage withAction>
      <PageHeader title="정산" />

      <Card className="bg-primary text-white ring-0">
        <p className="text-sm text-light">총 지출</p>
        <p className="mt-1 text-3xl font-bold">{formatMoney(Math.round(stats.totalKrw), "KRW")}</p>
        {trip.currency !== "KRW" && (
          <p className="mt-0.5 text-sm text-white/80">
            {formatMoney(stats.totalLocal, trip.currency)}
            {stats.otherCurrencies && " + 기타 통화"}
          </p>
        )}
        {stats.totalKrw > 0 && (
          <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-white/20">
            {Array.from(stats.byCategory.entries()).map(([c, v]) => (
              <span key={c} style={{ width: `${(v / stats.totalKrw) * 100}%`, backgroundColor: EXPENSE_CATEGORY_META[c].color }} />
            ))}
          </div>
        )}
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-white/80">
          {Array.from(stats.byCategory.entries()).map(([c, v]) => (
            <span key={c}>
              {EXPENSE_CATEGORY_META[c].label} {Math.round((v / stats.totalKrw) * 100)}%
            </span>
          ))}
        </div>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <Card>
          <p className="text-xs font-semibold text-ink-muted">나의 부담</p>
          <p className="mt-1 text-lg font-bold">{formatMoney(Math.round(stats.myShare), "KRW")}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold text-ink-muted">{myBalance >= 0 ? "받을 돈" : "보낼 돈"}</p>
          <p className={`mt-1 text-lg font-bold ${myBalance > 0 ? "text-success" : myBalance < 0 ? "text-danger" : ""}`}>{formatMoney(Math.abs(myBalance), "KRW")}</p>
        </Card>
      </div>

      <section className="mt-6">
        <h2 className="mb-3 text-sm font-bold text-ink-muted">최근 지출</h2>
        {expenses.length === 0 ? (
          <Card>
            <EmptyState icon={<Receipt className="h-8 w-8" />} title="아직 지출이 없어요" description="함께 쓴 돈을 기록하면 자동으로 정산해 드려요." />
          </Card>
        ) : (
          <ul className="overflow-hidden rounded-2xl bg-white ring-1 ring-border/60">
            {expenses.map((e) => {
              const meta = EXPENSE_CATEGORY_META[e.category];
              const n = e.expense_splits?.length ?? 0;
              return (
                <li key={e.id} className="border-b border-border/60 last:border-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(e);
                      setOpen(true);
                    }}
                    className="flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left active:bg-surface"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] text-white" style={{ backgroundColor: meta.color }}>
                      <meta.icon weight="fill" className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{e.description || meta.label}</span>
                      <span className="block text-xs text-ink-muted">
                        {memberName(e.paid_by)} 결제 · {n}명 나눔 · {format(new Date(e.created_at), "M/d")}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block font-bold">{formatMoney(Number(e.amount), e.currency)}</span>
                      {e.currency !== "KRW" && <span className="block text-xs text-ink-muted">{formatMoney(Math.round(expenseKrw(e, conv)), "KRW")}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="fixed inset-x-0 bottom-nav-offset z-20 mx-auto grid max-w-lg grid-cols-2 gap-2 px-4">
        <Button size="lg" variant="outline" className="bg-white shadow-lg" onClick={() => setSettleOpen(true)}>
          <HandCoins />
          정산하기
        </Button>
        <Button
          size="lg"
          className="shadow-lg"
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus />
          지출 추가
        </Button>
      </div>

      <ExpenseSheet open={open} onOpenChange={setOpen} expense={editing} />
      <SettleSheet open={settleOpen} onOpenChange={setSettleOpen} transfers={stats.transfers} />
    </TabPage>
  );
}
