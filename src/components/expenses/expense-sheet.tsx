"use client";

import { useEffect, useMemo, useState } from "react";
import { Trash2 } from "@/components/icons";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input, Label } from "@/components/ui/input";
import { UserAvatar } from "@/components/user-avatar";
import { useTrip } from "@/components/trip/trip-provider";
import { useExchangeRates } from "@/hooks/use-exchange-rates";
import { CURRENCIES, formatMoney } from "@/lib/constants";
import { EXPENSE_CATEGORY_META, splitEqually } from "@/lib/settlement";
import { createClient } from "@/lib/supabase/client";
import type { Expense, ExpenseCategory } from "@/types/db";

type Props = { open: boolean; onOpenChange: (o: boolean) => void; expense?: Expense | null; preset?: { amount?: number; category?: ExpenseCategory; description?: string; currency?: string } | null };

const decimalsFor = (c: string) => (c === "JPY" || c === "KRW" || c === "VND" ? 0 : 2);

export function ExpenseSheet({ open, onOpenChange, expense, preset }: Props) {
  const { trip, me, members, memberName } = useTrip();
  const { convert } = useExchangeRates();
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(trip.currency);
  const [paidBy, setPaidBy] = useState(me.id);
  const [participants, setParticipants] = useState<string[]>([]);
  const [splitType, setSplitType] = useState<"equal" | "custom">("equal");
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [category, setCategory] = useState<ExpenseCategory>("food");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmount(expense ? String(expense.amount) : preset?.amount ? String(preset.amount) : "");
    setCurrency(expense?.currency ?? preset?.currency ?? trip.currency);
    setPaidBy(expense?.paid_by ?? me.id);
    const splitIds = expense?.expense_splits?.map((s) => s.user_id);
    setParticipants(splitIds && splitIds.length ? splitIds : members.map((m) => m.user_id));
    setSplitType(expense?.split_type ?? "equal");
    setCustom(Object.fromEntries((expense?.expense_splits ?? []).map((s) => [s.user_id, String(s.amount)])));
    setCategory(expense?.category ?? preset?.category ?? "food");
    setDescription(expense?.description ?? preset?.description ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, expense, preset]);

  const value = Number(amount) || 0;
  const krw = currency === "KRW" ? value : convert(value, currency, "KRW");
  const customTotal = participants.reduce((s, id) => s + (Number(custom[id]) || 0), 0);
  const splits = useMemo(
    () =>
      splitType === "equal"
        ? splitEqually(value, participants, decimalsFor(currency))
        : participants.map((id) => ({ user_id: id, amount: Number(custom[id]) || 0 })),
    [splitType, value, participants, currency, custom]
  );

  const toggle = (id: string) => setParticipants((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const save = async () => {
    if (value <= 0) return toast.error("금액을 입력해 주세요.");
    if (participants.length === 0) return toast.error("함께 낸 사람을 골라 주세요.");
    if (splitType === "custom" && Math.abs(customTotal - value) > 0.009) return toast.error("나눈 금액의 합이 총액과 달라요.");
    setSaving(true);
    const supabase = createClient();
    const payload = {
      trip_id: trip.id,
      paid_by: paidBy,
      amount: value,
      currency,
      amount_krw: Number.isFinite(krw) ? Math.round(krw) : null,
      category,
      description: description.trim() || null,
      split_type: splitType,
    };
    let id = expense?.id;
    if (expense) {
      const { error } = await supabase.from("expenses").update(payload).eq("id", expense.id);
      if (error) {
        setSaving(false);
        return toast.error("저장하지 못했어요.");
      }
      await supabase.from("expense_splits").delete().eq("expense_id", expense.id);
    } else {
      const { data, error } = await supabase.from("expenses").insert(payload).select("id").single();
      if (error || !data) {
        setSaving(false);
        return toast.error("지출을 추가하지 못했어요.");
      }
      id = data.id;
    }
    const { error: splitError } = await supabase.from("expense_splits").insert(splits.map((s) => ({ ...s, expense_id: id })));
    setSaving(false);
    if (splitError) return toast.error("분담 내역을 저장하지 못했어요.");
    toast.success(expense ? "수정했어요." : "지출을 추가했어요.");
    onOpenChange(false);
  };

  const remove = async () => {
    if (!expense || !window.confirm("이 지출을 삭제할까요?")) return;
    const { error } = await createClient().from("expenses").delete().eq("id", expense.id);
    if (error) return toast.error("삭제하지 못했어요.");
    onOpenChange(false);
  };

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={expense ? "지출 수정" : "지출 추가"}>
      <div className="flex flex-col gap-5">
        <div>
          <Label htmlFor="exp-amount">금액</Label>
          <div className="flex gap-2">
            <select aria-label="통화" className="field h-14 w-28 font-semibold" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
            <Input
              id="exp-amount"
              autoFocus={!expense}
              inputMode="decimal"
              className="h-14 text-right text-2xl font-bold"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
            />
          </div>
          {currency !== "KRW" && value > 0 && Number.isFinite(krw) && <p className="mt-1 text-right text-sm text-ink-muted">≈ {formatMoney(Math.round(krw), "KRW")}</p>}
        </div>

        <div>
          <Label>결제한 사람</Label>
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
            {members.map((m) => (
              <Chip key={m.user_id} selected={paidBy === m.user_id} onClick={() => setPaidBy(m.user_id)}>
                <UserAvatar id={m.user_id} name={m.profile?.display_name} src={m.profile?.avatar_url} size={22} className="ring-0" />
                {memberName(m.user_id)}
              </Chip>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <Label className="mb-0">함께한 사람</Label>
            <div className="flex rounded-full bg-surface p-1 text-xs font-bold">
              {(["equal", "custom"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setSplitType(t)} className={`h-8 rounded-full px-3 ${splitType === t ? "bg-white text-primary shadow" : "text-ink-muted"}`}>
                  {t === "equal" ? "1/N" : "직접 입력"}
                </button>
              ))}
            </div>
          </div>
          <ul className="flex flex-col gap-1">
            {members.map((m) => {
              const on = participants.includes(m.user_id);
              const share = splits.find((s) => s.user_id === m.user_id)?.amount ?? 0;
              return (
                <li key={m.user_id} className="flex min-h-touch items-center gap-3 rounded-xl px-1">
                  <button type="button" onClick={() => toggle(m.user_id)} className="flex flex-1 items-center gap-3 text-left" aria-pressed={on}>
                    <span className={`flex h-6 w-6 items-center justify-center rounded-md border-2 ${on ? "border-primary bg-primary text-white" : "border-light"}`}>{on && "✓"}</span>
                    <UserAvatar id={m.user_id} name={m.profile?.display_name} src={m.profile?.avatar_url} size={28} />
                    <span className="font-semibold">{memberName(m.user_id)}</span>
                  </button>
                  {on &&
                    (splitType === "custom" ? (
                      <Input
                        aria-label={`${memberName(m.user_id)} 부담액`}
                        inputMode="decimal"
                        className="h-10 w-28 text-right"
                        value={custom[m.user_id] ?? ""}
                        onChange={(e) => setCustom((c) => ({ ...c, [m.user_id]: e.target.value.replace(/[^0-9.]/g, "") }))}
                      />
                    ) : (
                      <span className="text-sm font-semibold text-ink-muted">{formatMoney(share, currency)}</span>
                    ))}
                </li>
              );
            })}
          </ul>
          {splitType === "custom" && (
            <p className={`mt-1 text-right text-xs ${Math.abs(customTotal - value) > 0.009 ? "text-danger" : "text-success"}`}>
              합계 {formatMoney(customTotal, currency)} / {formatMoney(value, currency)}
            </p>
          )}
        </div>

        <div>
          <Label>카테고리</Label>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(EXPENSE_CATEGORY_META) as ExpenseCategory[]).map((c) => (
              <Chip key={c} selected={category === c} color={EXPENSE_CATEGORY_META[c].color} onClick={() => setCategory(c)}>
                {(() => {
                  const Icon = EXPENSE_CATEGORY_META[c].icon;
                  return <Icon weight={category === c ? "fill" : "duotone"} style={category === c ? undefined : { color: EXPENSE_CATEGORY_META[c].color }} />;
                })()}
                {EXPENSE_CATEGORY_META[c].label}
              </Chip>
            ))}
          </div>
        </div>

        <div>
          <Label htmlFor="exp-desc">내용 (선택)</Label>
          <Input id="exp-desc" placeholder="예) 이치란 라멘" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={60} />
        </div>

        <Button size="lg" onClick={save} disabled={saving}>
          {saving ? "저장 중…" : "저장"}
        </Button>
        {expense && (
          <Button variant="ghost" className="text-danger" onClick={remove}>
            <Trash2 />
            삭제
          </Button>
        )}
      </div>
    </BottomSheet>
  );
}
