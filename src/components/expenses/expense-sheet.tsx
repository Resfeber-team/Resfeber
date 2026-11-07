"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CalendarDays, Check, ChevronLeft, ChevronRight, MapPin, Minus, Plus, Receipt, Search, Trash2, Users, WifiOff } from "@/components/icons";
import { BottomSheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input, Segmented } from "@/components/ui/input";
import { UserAvatar } from "@/components/user-avatar";
import { useTrip } from "@/components/trip/trip-provider";
import { AmountKeypad, applyKey } from "@/components/expenses/amount-keypad";
import { useExchangeRates } from "@/hooks/use-exchange-rates";
import { useOnline } from "@/hooks/use-online";
import { CATEGORY_META, currencySymbol, formatMoney } from "@/lib/constants";
import { formatDate, todayISO, tripDays } from "@/lib/date";
import { decimalsFor, distribute, guessCategory, splitItemized } from "@/lib/expenses";
import { newId } from "@/lib/expense-actions";
import { EXPENSE_CATEGORY_META, splitEqually } from "@/lib/settlement";
import { cn } from "@/lib/utils";
import type { Expense, ExpenseCategory, ExpenseSplitType, ReceiptItem } from "@/types/db";

export type ExpensePreset = {
  amount?: number;
  currency?: string;
  description?: string;
  category?: ExpenseCategory;
  date?: string | null;
  merchant?: string | null;
  items?: ReceiptItem[];
};

type View = "main" | "payer" | "split" | "date" | "place";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  expense?: Expense | null;
  preset?: ExpensePreset | null;
  /** 새 지출의 기본 날짜 (필터 중인 날 등) */
  defaultDay?: string | null;
  onSubmit: (expense: Expense, isNew: boolean) => void;
  onDelete?: (expense: Expense) => void;
};

const CATEGORY_KEYS = Object.keys(EXPENSE_CATEGORY_META) as ExpenseCategory[];

function trimNum(v: number, decimals: number) {
  const s = v.toFixed(decimals);
  return decimals ? s.replace(/\.?0+$/, "") : s;
}

/** 큰 금액 표시: 자릿수가 늘어나면 글자를 줄여 한 줄을 유지 */
function amountSize(len: number) {
  if (len > 14) return "text-[30px]";
  if (len > 11) return "text-[36px]";
  if (len > 8) return "text-[42px]";
  return "text-[48px]";
}

export function ExpenseSheet({ open, onOpenChange, expense, preset, defaultDay, onSubmit, onDelete }: Props) {
  const { trip, me, members, memberName, memberById, markers } = useTrip();
  const { convert, ready: ratesReady } = useExchangeRates();
  const online = useOnline();
  const reduce = useReducedMotion();
  const memberIds = useMemo(() => members.map((m) => m.user_id), [members]);
  const days = useMemo(() => tripDays(trip.start_date, trip.end_date), [trip.start_date, trip.end_date]);

  const [view, setView] = useState<View>("main");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(trip.currency);
  const [paidBy, setPaidBy] = useState(me.id);
  const [participants, setParticipants] = useState<string[]>([]);
  const [mode, setMode] = useState<ExpenseSplitType>("equal");
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [items, setItems] = useState<ReceiptItem[]>([]);
  const [merchant, setMerchant] = useState<string | null>(null);
  const [category, setCategory] = useState<ExpenseCategory>("food");
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [day, setDay] = useState(todayISO());
  const [markerId, setMarkerId] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [placeQuery, setPlaceQuery] = useState("");

  // 시트를 열 때마다 초기화
  useEffect(() => {
    if (!open) return;
    const today = todayISO();
    const inTrip = today >= trip.start_date && today <= trip.end_date;
    const splits = expense?.expense_splits ?? [];
    setView("main");
    setTyping(false);
    setPlaceQuery("");
    setAmount(expense ? trimNum(Number(expense.amount), decimalsFor(expense.currency)) : preset?.amount ? String(preset.amount) : "");
    setCurrency(expense?.currency ?? preset?.currency ?? trip.currency);
    setPaidBy(expense?.paid_by ?? me.id);
    setParticipants(splits.length ? splits.map((s) => s.user_id) : memberIds);
    setMode(expense?.split_type ?? (preset?.items?.length ? "equal" : "equal"));
    setCustom(Object.fromEntries(splits.map((s) => [s.user_id, String(s.amount)])));
    setWeights(Object.fromEntries(splits.map((s) => [s.user_id, Number(s.weight) || 1])));
    setItems(expense?.receipt?.items ?? preset?.items ?? []);
    setMerchant(expense?.receipt?.merchant ?? preset?.merchant ?? null);
    setCategory(expense?.category ?? preset?.category ?? "food");
    setCategoryTouched(Boolean(expense || preset?.category));
    setDescription(expense?.description ?? preset?.description ?? "");
    setDay(expense?.spent_at ?? preset?.date ?? (inTrip ? today : (defaultDay ?? today)));
    setMarkerId(expense?.marker_id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, expense, preset]);

  const decimals = decimalsFor(currency);
  const value = Number(amount) || 0;
  const onKey = useCallback((k: string) => setAmount((v) => applyKey(v, k, decimals)), [decimals]);

  // 표시용 금액: 입력 중인 소수점까지 그대로 보여준다
  const display = useMemo(() => {
    if (!amount) return "0";
    const [i, f] = amount.split(".");
    const int = Number(i || 0).toLocaleString("ko-KR");
    return f != null ? `${int}.${f}` : int;
  }, [amount]);

  const otherCurrency = currency === "KRW" ? trip.currency : "KRW";
  const converted = value > 0 && currency !== otherCurrency ? convert(value, currency, otherCurrency) : NaN;
  const currencyOptions = useMemo(() => {
    const list = [trip.currency, "KRW"];
    if (!list.includes(currency)) list.push(currency);
    return Array.from(new Set(list));
  }, [trip.currency, currency]);

  const splits = useMemo(() => {
    const ids = participants.filter((id) => memberIds.includes(id) || id === paidBy);
    if (mode === "custom")
      return ids.map((id) => ({
        user_id: id,
        amount: Number(custom[id]) || 0,
        weight: null as number | null,
      }));
    if (mode === "ratio")
      return distribute(
        value,
        ids.map((id) => ({ user_id: id, weight: weights[id] ?? 1 })),
        decimals,
      );
    if (mode === "itemized") return splitItemized(value, items, ids, decimals);
    return splitEqually(value, ids, decimals).map((s) => ({
      ...s,
      weight: null as number | null,
    }));
  }, [mode, participants, memberIds, paidBy, custom, weights, value, decimals, items]);

  const customTotal = mode === "custom" ? splits.reduce((s, x) => s + x.amount, 0) : value;
  const remaining = Math.round((value - customTotal) * 10 ** decimals) / 10 ** decimals;

  const problem = !online
    ? "오프라인이라 저장할 수 없어요"
    : !Number.isFinite(value) || value <= 0
      ? "금액을 입력해 주세요"
      : participants.length === 0
        ? "나눌 사람을 골라 주세요"
        : mode === "custom" && remaining !== 0
          ? remaining > 0
            ? `${formatMoney(remaining, currency)}을 더 나눠야 해요`
            : `${formatMoney(-remaining, currency)} 초과했어요`
          : null;

  // 내용으로 카테고리 자동 추측 (직접 고르지 않았을 때만)
  const onDescription = (text: string) => {
    setDescription(text);
    if (!categoryTouched) {
      const g = guessCategory(text);
      if (g) setCategory(g);
    }
  };

  const submit = () => {
    if (problem) return;
    const id = expense?.id ?? newId();
    const sameMoney = expense && Number(expense.amount) === value && expense.currency === currency;
    const krw = currency === "KRW" ? value : convert(value, currency, "KRW");
    const next: Expense = {
      id,
      trip_id: trip.id,
      paid_by: paidBy,
      amount: value,
      currency,
      amount_krw: sameMoney ? expense.amount_krw : Number.isFinite(krw) ? Math.round(krw) : null,
      category,
      description: description.trim() || merchant || null,
      marker_id: markerId,
      split_type: mode,
      created_at: expense?.created_at ?? new Date().toISOString(),
      created_by: expense?.created_by ?? me.id,
      spent_at: day,
      receipt: items.length ? { merchant, items } : null,
      expense_splits: splits
        .filter((s) => s.amount > 0 || mode === "equal")
        .map((s) => ({
          expense_id: id,
          user_id: s.user_id,
          amount: s.amount,
          settled: false,
          weight: mode === "ratio" ? s.weight : null,
        })),
    };
    onSubmit(next, !expense);
    onOpenChange(false);
  };

  const toggle = (id: string) => setParticipants((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const marker = markers.find((m) => m.id === markerId);
  const payer = memberById(paidBy);

  const splitSummary =
    participants.length === 0
      ? "나눌 사람 없음"
      : mode === "equal"
        ? participants.length === memberIds.length
          ? `모두 ${participants.length}명 1/N`
          : `${participants.length}명 1/N`
        : mode === "custom"
          ? `${participants.length}명 직접 금액`
          : mode === "ratio"
            ? `${participants.length}명 비율`
            : "항목별";

  const back = (
    <button type="button" onClick={() => setView("main")} className="-ml-2 flex h-11 items-center gap-0.5 pr-2 text-[17px] font-bold" aria-label="돌아가기">
      <ChevronLeft className="h-5 w-5" />
      {
        {
          payer: "결제한 사람",
          split: "나누는 방법",
          date: "날짜",
          place: "장소 연결",
          main: "",
        }[view]
      }
    </button>
  );

  const footer =
    view === "main" ? (
      <div className="flex flex-col gap-2">
        {!online && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-ink-muted" role="status">
            <WifiOff className="h-4 w-4" />
            연결되면 저장할 수 있어요. 입력한 내용은 그대로 남아 있어요.
          </p>
        )}
        <Button size="lg" className="w-full" disabled={Boolean(problem)} onClick={submit}>
          {problem ?? (expense ? "수정 완료" : `${formatMoney(value, currency)} 기록하기`)}
        </Button>
      </div>
    ) : (
      <Button size="lg" className="w-full" onClick={() => setView("main")} disabled={view === "split" && participants.length === 0}>
        완료
      </Button>
    );

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={view === "main" ? (expense ? "지출 수정" : "지출 기록") : back}
      footer={footer}
      bodyClassName="pt-2"
      headerRight={
        view === "main" && expense && onDelete ? (
          <button
            type="button"
            aria-label="이 지출 삭제"
            onClick={() => {
              onDelete(expense);
              onOpenChange(false);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-danger/10 text-danger active:scale-90"
          >
            <Trash2 className="h-[18px] w-[18px]" />
          </button>
        ) : undefined
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          initial={reduce ? false : { opacity: 0, x: view === "main" ? -16 : 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? undefined : { opacity: 0, x: view === "main" ? -16 : 16 }}
          transition={{ duration: 0.16, ease: [0.32, 0.72, 0, 1] }}
        >
          {view === "main" && (
            <div className="flex flex-col gap-3">
              {/* 금액 */}
              <div className="flex flex-col items-center pt-1">
                {currencyOptions.length > 1 && (
                  <Segmented
                    size="sm"
                    className="w-auto min-w-[160px]"
                    value={currency}
                    onChange={setCurrency}
                    options={currencyOptions.map((c) => ({
                      value: c,
                      label: `${currencySymbol(c)} ${c}`,
                    }))}
                  />
                )}
                <p
                  className={cn(
                    "mt-2 max-w-full truncate font-extrabold tabular tracking-tight",
                    amountSize(display.length),
                    value > 0 ? "text-ink" : "text-ink-subtle",
                  )}
                  aria-live="polite"
                  aria-label={`금액 ${formatMoney(value, currency)}`}
                >
                  <span className="mr-1 align-[0.15em] text-[0.55em] font-bold text-ink-muted">{currencySymbol(currency)}</span>
                  {display}
                </p>
                <p className="h-5 text-sm font-medium tabular text-ink-muted">
                  {value > 0 && currency !== otherCurrency
                    ? Number.isFinite(converted)
                      ? `≈ ${formatMoney(decimalsFor(otherCurrency) ? converted : Math.round(converted), otherCurrency)}`
                      : ratesReady
                        ? ""
                        : "환율 불러오는 중…"
                    : ""}
                </p>
              </div>

              {/* 내용 + 카테고리 */}
              <div className="flex items-center gap-2 rounded-xl bg-fill pl-3 focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/30">
                {(() => {
                  const meta = EXPENSE_CATEGORY_META[category];
                  return (
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-white"
                      style={{ backgroundColor: meta.color }}
                      aria-hidden
                    >
                      <meta.icon weight="fill" className="h-[18px] w-[18px]" />
                    </span>
                  );
                })()}
                <input
                  aria-label="어디에 썼나요"
                  className="h-12 min-w-0 flex-1 bg-transparent pr-3 text-base font-medium outline-none placeholder:font-normal placeholder:text-ink-subtle"
                  placeholder={merchant ?? "어디에 썼나요? 예) 이치란 라멘"}
                  value={description}
                  maxLength={60}
                  enterKeyHint="done"
                  onFocus={() => setTyping(true)}
                  onBlur={() => setTyping(false)}
                  onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                  onChange={(e) => onDescription(e.target.value)}
                />
              </div>
              <div className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto px-5" role="radiogroup" aria-label="카테고리">
                {CATEGORY_KEYS.map((c) => {
                  const meta = EXPENSE_CATEGORY_META[c];
                  const on = category === c;
                  return (
                    <Chip
                      key={c}
                      size="sm"
                      role="radio"
                      aria-checked={on}
                      selected={on}
                      className="h-9"
                      onClick={() => {
                        setCategory(c);
                        setCategoryTouched(true);
                      }}
                    >
                      <meta.icon weight={on ? "fill" : "regular"} style={on ? undefined : { color: meta.color }} />
                      {meta.label}
                    </Chip>
                  );
                })}
              </div>

              {/* 누가·누구와·언제·어디 */}
              <div className="grid grid-cols-2 gap-2">
                <MetaButton
                  label="결제"
                  onClick={() => setView("payer")}
                  icon={<UserAvatar id={paidBy} name={payer?.profile?.display_name} src={payer?.profile?.avatar_url} size={24} className="ring-0" />}
                  value={paidBy === me.id ? "내가 냈어요" : `${memberName(paidBy)}`}
                />
                <MetaButton
                  label="나누기"
                  onClick={() => setView("split")}
                  icon={<Users className="h-5 w-5 text-ink-muted" />}
                  value={splitSummary}
                  danger={participants.length === 0}
                />
                <MetaButton
                  label="날짜"
                  onClick={() => setView("date")}
                  icon={<CalendarDays className="h-5 w-5 text-ink-muted" />}
                  value={dayText(day, days)}
                />
                <MetaButton
                  label="장소"
                  onClick={() => setView("place")}
                  icon={<MapPin className="h-5 w-5 text-ink-muted" />}
                  value={marker?.name ?? "연결 안 함"}
                  muted={!marker}
                />
              </div>

              {!typing && (
                <div className="pt-1">
                  <AmountKeypad decimals={decimals} onKey={onKey} disabled={!open || view !== "main"} />
                </div>
              )}
            </div>
          )}

          {view === "payer" && (
            <ul className="flex flex-col gap-1" role="radiogroup" aria-label="결제한 사람">
              {members.map((m) => {
                const on = paidBy === m.user_id;
                return (
                  <li key={m.user_id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        setPaidBy(m.user_id);
                        setView("main");
                      }}
                      className={cn("flex min-h-[56px] w-full items-center gap-3 rounded-xl px-3 text-left active:bg-fill", on && "bg-primary/[0.06]")}
                    >
                      <UserAvatar id={m.user_id} name={m.profile?.display_name} src={m.profile?.avatar_url} size={36} />
                      <span className="min-w-0 flex-1 truncate font-semibold">{memberName(m.user_id)}</span>
                      {on && <Check className="h-5 w-5 text-primary" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {view === "split" && (
            <SplitEditor
              mode={mode}
              setMode={setMode}
              participants={participants}
              setParticipants={setParticipants}
              toggle={toggle}
              custom={custom}
              setCustom={setCustom}
              weights={weights}
              setWeights={setWeights}
              items={items}
              setItems={setItems}
              splits={splits}
              currency={currency}
              value={value}
              remaining={remaining}
            />
          )}

          {view === "date" && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-2">
                {days.map((d, i) => (
                  <Chip
                    key={d}
                    selected={day === d}
                    className="h-12 justify-start rounded-xl px-3"
                    onClick={() => {
                      setDay(d);
                      setView("main");
                    }}
                  >
                    <span className="text-xs font-bold opacity-70">{i + 1}일차</span>
                    {formatDate(d, "M/d (EEE)")}
                  </Chip>
                ))}
              </div>
              <label className="flex flex-col gap-2 text-[13px] font-semibold text-ink-muted">
                다른 날짜
                <Input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
              </label>
            </div>
          )}

          {view === "place" && (
            <div className="flex flex-col gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-subtle" />
                <Input
                  aria-label="장소 검색"
                  className="pl-11"
                  placeholder="지도에 저장한 장소 검색"
                  value={placeQuery}
                  onChange={(e) => setPlaceQuery(e.target.value)}
                />
              </div>
              <ul className="flex flex-col">
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setMarkerId(null);
                      setView("main");
                    }}
                    className="flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3 text-left font-semibold text-ink-muted active:bg-fill"
                  >
                    연결 안 함{!markerId && <Check className="ml-auto h-5 w-5 text-primary" />}
                  </button>
                </li>
                {markers
                  .filter((m) => !placeQuery.trim() || m.name.toLowerCase().includes(placeQuery.trim().toLowerCase()))
                  .slice(0, 60)
                  .map((m) => {
                    const meta = CATEGORY_META[m.category];
                    return (
                      <li key={m.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setMarkerId(m.id);
                            if (!expense && m.date_tag) setDay(m.date_tag);
                            if (!description.trim()) onDescription(m.name);
                            setView("main");
                          }}
                          className="flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3 text-left active:bg-fill"
                        >
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                            style={{
                              backgroundColor: `${meta.color}1A`,
                              color: meta.color,
                            }}
                          >
                            <meta.icon weight="fill" className="h-[18px] w-[18px]" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{m.name}</span>
                            {m.date_tag && <span className="block text-xs text-ink-muted">{formatDate(m.date_tag, "M/d (EEE)")} 일정</span>}
                          </span>
                          {markerId === m.id && <Check className="h-5 w-5 text-primary" />}
                        </button>
                      </li>
                    );
                  })}
                {markers.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-muted">지도에 저장한 장소가 아직 없어요.</li>}
              </ul>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </BottomSheet>
  );
}

function dayText(day: string, days: string[]) {
  const i = days.indexOf(day);
  const base = formatDate(day, "M/d (EEE)");
  if (day === todayISO()) return `오늘 · ${base}`;
  return i >= 0 ? `${i + 1}일차 · ${base}` : base;
}

function MetaButton({
  label,
  value,
  icon,
  onClick,
  danger,
  muted,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  muted?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-[52px] min-w-0 items-center gap-2.5 rounded-xl px-3 py-2 text-left ring-1 transition-colors active:bg-fill",
        danger ? "ring-danger/50" : "ring-border",
      )}
    >
      <span className="flex h-6 w-6 shrink-0 items-center justify-center">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-2xs font-semibold text-ink-muted">{label}</span>
        <span className={cn("block truncate text-[13px] font-semibold", danger ? "text-danger" : muted ? "text-ink-muted" : "text-ink")}>{value}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-ink-subtle" />
    </button>
  );
}

type SplitRow = { user_id: string; amount: number; weight?: number | null };

function SplitEditor({
  mode,
  setMode,
  participants,
  setParticipants,
  toggle,
  custom,
  setCustom,
  weights,
  setWeights,
  items,
  setItems,
  splits,
  currency,
  value,
  remaining,
}: {
  mode: ExpenseSplitType;
  setMode: (m: ExpenseSplitType) => void;
  participants: string[];
  setParticipants: (p: string[]) => void;
  toggle: (id: string) => void;
  custom: Record<string, string>;
  setCustom: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  weights: Record<string, number>;
  setWeights: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  items: ReceiptItem[];
  setItems: React.Dispatch<React.SetStateAction<ReceiptItem[]>>;
  splits: SplitRow[];
  currency: string;
  value: number;
  remaining: number;
}) {
  const { members, memberName, me } = useTrip();
  const decimals = decimalsFor(currency);
  const shareOf = (id: string) => splits.find((s) => s.user_id === id)?.amount ?? 0;
  const options: { value: ExpenseSplitType; label: string }[] = [
    { value: "equal", label: "1/N" },
    { value: "custom", label: "직접 금액" },
    { value: "ratio", label: "비율" },
  ];
  if (items.length) options.push({ value: "itemized", label: "항목별" });

  const fillRemaining = () => {
    const empty = participants.filter((id) => !(Number(custom[id]) > 0));
    const targets = empty.length ? empty : participants;
    const add = distribute(
      remaining,
      targets.map((id) => ({ user_id: id, weight: 1 })),
      decimals,
    );
    setCustom((c) => {
      const next = { ...c };
      add.forEach((a) => (next[a.user_id] = trimNum((Number(c[a.user_id]) || 0) + a.amount, decimals)));
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <Segmented value={mode} onChange={setMode} options={options} />

      {mode === "itemized" ? (
        <ItemizedEditor items={items} setItems={setItems} participants={participants} currency={currency} />
      ) : (
        <>
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-semibold text-ink-muted">
              {participants.length}/{members.length}명 함께
            </p>
            <div className="flex gap-1.5">
              <Chip size="sm" onClick={() => setParticipants(members.map((m) => m.user_id))}>
                모두
              </Chip>
              <Chip size="sm" onClick={() => setParticipants([me.id])}>
                나만
              </Chip>
            </div>
          </div>
          <ul className="flex flex-col">
            {members.map((m) => {
              const on = participants.includes(m.user_id);
              const w = weights[m.user_id] ?? 1;
              return (
                <li key={m.user_id} className="flex min-h-[56px] items-center gap-2 border-b border-border/60 last:border-0">
                  <button
                    type="button"
                    onClick={() => toggle(m.user_id)}
                    className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 text-left"
                    aria-pressed={on}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                        on ? "border-primary bg-primary text-white" : "border-light bg-white",
                      )}
                    >
                      {on && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <UserAvatar id={m.user_id} name={m.profile?.display_name} src={m.profile?.avatar_url} size={32} className="ring-0" />
                    <span className={cn("min-w-0 flex-1 truncate font-semibold", !on && "text-ink-muted")}>{memberName(m.user_id)}</span>
                  </button>
                  {on && mode === "equal" && (
                    <span className="shrink-0 text-sm font-semibold tabular text-ink-muted">{formatMoney(shareOf(m.user_id), currency)}</span>
                  )}
                  {on && mode === "custom" && (
                    <div className="relative w-32 shrink-0">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-subtle">
                        {currencySymbol(currency)}
                      </span>
                      <input
                        aria-label={`${memberName(m.user_id)} 부담액`}
                        inputMode={decimals ? "decimal" : "numeric"}
                        className="field h-11 pl-8 pr-3 text-right font-semibold tabular"
                        placeholder="0"
                        value={custom[m.user_id] ?? ""}
                        onChange={(e) =>
                          setCustom((c) => ({
                            ...c,
                            [m.user_id]: e.target.value.replace(decimals ? /[^0-9.]/g : /[^0-9]/g, "").slice(0, 14),
                          }))
                        }
                      />
                    </div>
                  )}
                  {on && mode === "ratio" && (
                    <div className="flex shrink-0 flex-col items-end">
                      <div className="flex items-center rounded-full bg-fill">
                        <button
                          type="button"
                          aria-label={`${memberName(m.user_id)} 몫 줄이기`}
                          disabled={w <= 1}
                          onClick={() =>
                            setWeights((x) => ({
                              ...x,
                              [m.user_id]: Math.max(1, w - 1),
                            }))
                          }
                          className="flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-30"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-6 text-center font-bold tabular" aria-live="polite">
                          {w}
                        </span>
                        <button
                          type="button"
                          aria-label={`${memberName(m.user_id)} 몫 늘리기`}
                          disabled={w >= 20}
                          onClick={() =>
                            setWeights((x) => ({
                              ...x,
                              [m.user_id]: Math.min(20, w + 1),
                            }))
                          }
                          className="flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-30"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                      <span className="mt-0.5 text-xs tabular text-ink-muted">{formatMoney(shareOf(m.user_id), currency)}</span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {mode === "custom" && value > 0 && (
            <div className={cn("flex items-center justify-between rounded-xl px-3 py-2.5", remaining === 0 ? "bg-success/10" : "bg-warning/10")}>
              <p className={cn("text-sm font-semibold tabular", remaining === 0 ? "text-[#067647]" : "text-[#93370D]")}>
                {remaining === 0
                  ? "총액과 딱 맞아요"
                  : remaining > 0
                    ? `${formatMoney(remaining, currency)} 남았어요`
                    : `${formatMoney(-remaining, currency)} 넘었어요`}
              </p>
              {remaining > 0 && participants.length > 0 && (
                <Button size="sm" variant="outline" onClick={fillRemaining}>
                  남은 금액 나누기
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ItemizedEditor({
  items,
  setItems,
  participants,
  currency,
}: {
  items: ReceiptItem[];
  setItems: React.Dispatch<React.SetStateAction<ReceiptItem[]>>;
  participants: string[];
  currency: string;
}) {
  const { members, memberName } = useTrip();
  const itemsTotal = items.reduce((s, it) => s + it.price, 0);

  const toggle = (idx: number, id: string) =>
    setItems((list) =>
      list.map((it, i) => {
        if (i !== idx) return it;
        const cur = it.user_ids && it.user_ids.length ? it.user_ids : participants;
        const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
        return { ...it, user_ids: next };
      }),
    );

  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-1.5 text-[13px] text-ink-muted">
        <Receipt className="h-4 w-4" />
        항목마다 먹은 사람만 남겨 주세요. 세금·봉사료는 각자 금액 비율로 나눠요.
      </p>
      <ul className="flex flex-col gap-2">
        {items.map((it, idx) => {
          const ids = it.user_ids && it.user_ids.length ? it.user_ids : participants;
          return (
            <li key={`${it.name}-${idx}`} className="rounded-xl bg-fill p-3">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{it.name_ko || it.name}</p>
                  {it.name_ko && it.name_ko !== it.name && <p className="truncate text-xs text-ink-muted">{it.name}</p>}
                </div>
                <p className="shrink-0 font-semibold tabular">
                  {it.qty > 1 && <span className="mr-1 text-xs text-ink-muted">×{it.qty}</span>}
                  {formatMoney(it.price, currency)}
                </p>
              </div>
              <div className="no-scrollbar -mx-3 mt-2 flex gap-1.5 overflow-x-auto px-3">
                {members.map((m) => {
                  const on = ids.includes(m.user_id);
                  return (
                    <button
                      key={m.user_id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(idx, m.user_id)}
                      className={cn(
                        "flex h-10 shrink-0 items-center gap-1.5 rounded-full pl-1 pr-3 text-[13px] font-semibold transition-colors",
                        on ? "bg-ink text-white" : "bg-white text-ink-muted ring-1 ring-border",
                      )}
                    >
                      <UserAvatar
                        id={m.user_id}
                        name={m.profile?.display_name}
                        src={m.profile?.avatar_url}
                        size={28}
                        className={cn("ring-0", !on && "opacity-50")}
                      />
                      <span className="max-w-[6rem] truncate">{memberName(m.user_id)}</span>
                    </button>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-right text-xs tabular text-ink-muted">항목 합계 {formatMoney(itemsTotal, currency)}</p>
    </div>
  );
}
