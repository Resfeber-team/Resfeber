"use client";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Check, Share2 } from "@/components/icons";
import { BottomSheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/card";
import { useTrip } from "@/components/trip/trip-provider";
import { useExpenses, useSettlements } from "@/hooks/use-trip-data";
import { useOnline } from "@/hooks/use-online";
import { formatMoney } from "@/lib/constants";
import { kakaoPayLink, tossLink, type Transfer } from "@/lib/settlement";
import { insertSettlement, deleteSettlement } from "@/lib/expense-actions";

export function SettleSheet({ open, onOpenChange, transfers }: { open: boolean; onOpenChange: (o: boolean) => void; transfers: Transfer[] }) {
  const { trip, me, memberById, memberName } = useTrip();
  const { data: expenses } = useExpenses(trip.id);
  const history = useSettlements(trip.id);
  const online = useOnline();
  const [busy, setBusy] = useState<string | null>(null);
  const pending = useRef(false);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const markDone = async (t: Transfer) => {
    if (pending.current || !online) return;
    const key = `${t.from}:${t.to}`;
    const amount = Number(amounts[key] ?? t.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > t.amount) return void toast.error("남은 금액 이내의 원 단위 금액을 입력해 주세요.");
    if (!window.confirm(`${memberName(t.from)} → ${memberName(t.to)} ${formatMoney(amount, "KRW")} 송금이 실제로 완료됐나요?`)) return;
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
      if (error) throw error;
      history.setData((p) => (p.some((s) => s.id === id) ? p : [row, ...p]));
      setAmounts((p) => {
        const next = { ...p };
        delete next[key];
        return next;
      });
      toast.success("송금 완료로 기록했어요.");
    } catch {
      toast.error("기록하지 못했어요. 다시 시도해 주세요.");
    } finally {
      pending.current = false;
      setBusy(null);
    }
  };
  const undo = async (id: string) => {
    if (!online || pending.current || !window.confirm("이 송금 완료 기록을 취소할까요? 실제 송금은 취소되지 않아요.")) return;
    pending.current = true;
    setBusy(id);
    try {
      const error = await deleteSettlement(id);
      if (error) throw error;
      history.setData((p) => p.filter((s) => s.id !== id));
      toast.success("완료 기록을 취소했어요.");
    } catch {
      toast.error("취소하지 못했어요.");
    } finally {
      pending.current = false;
      setBusy(null);
    }
  };
  const share = async () => {
    const text = [`[${trip.name}] 정산 결과`, ...transfers.map((t) => `${memberName(t.from)} → ${memberName(t.to)} ${formatMoney(t.amount, "KRW")}`)].join(
      "\n",
    );
    try {
      if (navigator.share) await navigator.share({ title: `${trip.name} 정산`, text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success("정산 내용을 복사했어요.");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error("공유하지 못했어요.");
    }
  };
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="정산하기" description="잔액을 기준으로 송금 경로를 정리했어요">
      <div className="space-y-4">
        {!online && <p className="text-sm text-ink-muted">온라인에 연결하면 송금을 기록할 수 있어요.</p>}
        {!transfers.length ? (
          <EmptyState icon={<Check />} title="모두 정산됐어요" description="남은 송금이 없어요." />
        ) : (
          transfers.map((t) => {
            const key = `${t.from}:${t.to}`;
            const involved = me.id === t.from || me.id === t.to;
            const to = memberById(t.to);
            const kakao = kakaoPayLink(to?.profile?.kakaopay_code);
            return (
              <div key={key} className="rounded-2xl border border-border p-4">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <span className="truncate">{memberName(t.from)}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                  <span className="truncate">{memberName(t.to)}</span>
                </p>
                <p className="mt-2 text-2xl font-bold tabular">{formatMoney(t.amount, "KRW")}</p>
                {t.from === me.id && (
                  <div className="mt-3 flex gap-2">
                    <Button asChild size="sm">
                      <a href={tossLink(to?.profile?.toss_id, Number(amounts[key] ?? t.amount))}>토스로 송금</a>
                    </Button>
                    {kakao && (
                      <Button variant="outline" asChild size="sm">
                        <a href={kakao} target="_blank" rel="noreferrer">
                          카카오페이
                        </a>
                      </Button>
                    )}
                  </div>
                )}
                {involved && (
                  <div className="mt-3 space-y-2">
                    <label className="flex items-center gap-2 text-xs text-ink-muted">
                      실제 송금액
                      <Input
                        aria-label="실제 송금액"
                        className="w-36 text-right tabular"
                        inputMode="numeric"
                        value={amounts[key] ?? String(t.amount)}
                        onChange={(e) =>
                          setAmounts((p) => ({
                            ...p,
                            [key]: e.target.value.replace(/[^0-9]/g, ""),
                          }))
                        }
                      />
                      원
                    </label>
                    <Button variant="soft" className="w-full" disabled={!!busy || !online} onClick={() => markDone(t)}>
                      {busy === key ? "기록 중…" : t.from === me.id ? "송금 완료 기록" : "받은 금액 기록"}
                    </Button>
                  </div>
                )}
              </div>
            );
          })
        )}
        <Button variant="outline" className="w-full" onClick={share}>
          <Share2 />
          정산 결과 공유
        </Button>
        {history.data.length > 0 && (
          <section>
            <h3 className="mb-2 font-semibold">송금 기록</h3>
            <ul className="divide-y divide-border">
              {history.data.map((s) => (
                <li key={s.id} className="py-3">
                  <p className="text-sm">
                    {memberName(s.from_user)} → {memberName(s.to_user)} · {formatMoney(s.amount_krw, "KRW")}
                  </p>
                  <p className="text-xs text-ink-muted">{new Date(s.created_at).toLocaleDateString("ko-KR")}</p>
                  {(s.from_user === me.id || s.to_user === me.id) && (
                    <Button variant="ghost" size="sm" disabled={!!busy || !online} onClick={() => undo(s.id)}>
                      완료 기록 취소
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </BottomSheet>
  );
}
