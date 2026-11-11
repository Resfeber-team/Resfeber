import { CircleDollarSign, ForkKnife, ShoppingBag, Ticket, TrainFront } from "@/components/icons";
import { parsePaymentLink } from "@/lib/payment-links";
import type { Expense, Settlement } from "@/types/db";

export type Transfer = { from: string; to: string; amount: number };

export const EXPENSE_CATEGORY_META = {
  food: { label: "식비", emoji: "🍜", color: "#F43F5E", icon: ForkKnife },
  transport: { label: "교통", emoji: "🚃", color: "#10B981", icon: TrainFront },
  ticket: { label: "입장료", emoji: "🎟️", color: "#6366F1", icon: Ticket },
  shopping: { label: "쇼핑", emoji: "🛍️", color: "#F59E0B", icon: ShoppingBag },
  other: {
    label: "기타",
    emoji: "💳",
    color: "#64748B",
    icon: CircleDollarSign,
  },
} as const;

export function expenseKrw(e: Pick<Expense, "amount" | "amount_krw" | "currency">, convert?: (a: number, from: string) => number) {
  if (e.currency === "KRW") return Number(e.amount);
  if (e.amount_krw != null) return Number(e.amount_krw);
  const v = convert?.(Number(e.amount), e.currency);
  return v != null && Number.isFinite(v) ? v : 0;
}

/** 멤버별 순 잔액(원화). 양수 = 받을 돈, 음수 = 보낼 돈 */
export function computeBalances(memberIds: string[], expenses: Expense[], settlements: Settlement[], convert?: (a: number, from: string) => number) {
  const bal = new Map<string, number>(memberIds.map((id) => [id, 0]));
  const add = (id: string, v: number) => bal.set(id, (bal.get(id) ?? 0) + v);

  for (const e of expenses) {
    const krw = expenseKrw(e, convert);
    const splits = e.expense_splits ?? [];
    const total = splits.reduce((s, x) => s + Number(x.amount), 0);
    if (krw <= 0 || total <= 0) continue;
    add(e.paid_by, krw);
    for (const s of splits) add(s.user_id, -(Number(s.amount) / total) * krw);
  }
  for (const s of settlements) {
    add(s.from_user, Number(s.amount_krw));
    add(s.to_user, -Number(s.amount_krw));
  }
  // 정수 원화 잔액의 합계를 보존한다. 잔여 원은 소수 부분이 큰 순서로 배분한다.
  const entries = Array.from(bal, ([id, value]) => ({
    id,
    floor: Math.floor(value),
    fraction: value - Math.floor(value),
  }));
  const remainder = -entries.reduce((sum, e) => sum + e.floor, 0);
  entries.sort((a, b) => b.fraction - a.fraction || a.id.localeCompare(b.id));
  return new Map(entries.map((e, i) => [e.id, e.floor + (i < remainder ? 1 : 0)]));
}

/** 최소 송금 횟수에 가까운 정산 목록 (큰 채무자 ↔ 큰 채권자부터 매칭) */
export function minimizeTransfers(balances: Map<string, number>, threshold = 1): Transfer[] {
  const debtors: { id: string; amt: number }[] = [];
  const creditors: { id: string; amt: number }[] = [];
  balances.forEach((v, id) => {
    const r = Math.round(v);
    if (r <= -threshold) debtors.push({ id, amt: -r });
    else if (r >= threshold) creditors.push({ id, amt: r });
  });
  debtors.sort((a, b) => b.amt - a.amt);
  creditors.sort((a, b) => b.amt - a.amt);

  const result: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amt, creditors[j].amt);
    if (pay >= threshold) result.push({ from: debtors[i].id, to: creditors[j].id, amount: pay });
    debtors[i].amt -= pay;
    creditors[j].amt -= pay;
    if (debtors[i].amt < threshold) i++;
    if (creditors[j].amt < threshold) j++;
  }
  // 소규모 여행은 가능한 매칭도 비교한다. 큰 그룹은 탐색 비용을 제한한다.
  if (debtors.length + creditors.length <= 10 && result.length > 1) {
    const debts = Array.from(balances, ([id, v]) => ({ id, amt: -Math.round(v) })).filter((v) => v.amt >= threshold);
    const credits = Array.from(balances, ([id, v]) => ({ id, amt: Math.round(v) })).filter((v) => v.amt >= threshold);
    let best = result;
    let visits = 0;
    const path: Transfer[] = [];
    const search = (index: number) => {
      if (++visits > 20_000) return;
      while (index < debts.length && debts[index].amt < threshold) index++;
      if (index === debts.length) { if (credits.every((c) => c.amt < threshold) && path.length < best.length) best = path.map((t) => ({ ...t })); return; }
      const remainingDebts = debts.slice(index).filter((d) => d.amt >= threshold).length;
      const remainingCredits = credits.filter((c) => c.amt >= threshold).length;
      if (path.length + Math.max(remainingDebts, remainingCredits) >= best.length) return;
      const seen = new Set<number>();
      for (const credit of credits) {
        if (credit.amt < threshold || seen.has(credit.amt)) continue;
        seen.add(credit.amt);
        const pay = Math.min(debts[index].amt, credit.amt);
        debts[index].amt -= pay; credit.amt -= pay;
        path.push({ from: debts[index].id, to: credit.id, amount: pay });
        search(index);
        path.pop(); debts[index].amt += pay; credit.amt += pay;
      }
    };
    search(0);
    return best;
  }
  return result;
}

/** 균등 분배: 소수점 오차는 앞사람부터 1단위씩 배분 */
export function splitEqually(amount: number, userIds: string[], decimals = 0) {
  if (userIds.length === 0) return [];
  const unit = 10 ** decimals;
  const totalUnits = Math.round(amount * unit);
  const base = Math.floor(totalUnits / userIds.length);
  let rest = totalUnits - base * userIds.length;
  return userIds.map((id) => {
    const extra = rest > 0 ? 1 : 0;
    rest -= extra;
    return { user_id: id, amount: (base + extra) / unit };
  });
}

/** 토스 송금 화면 (받는 계좌·금액이 채워진 상태로 열림). 모바일 토스 앱에서만 동작 */
export function tossLink(bank: string, account: string, amount: number) {
  const params = new URLSearchParams({ bank, accountNo: account.replace(/[^0-9]/g, ""), amount: String(Math.round(amount)) });
  return `supertoss://send?${params.toString()}`;
}

/**
 * 카카오페이 송금코드 링크. amount 를 주면 qr.kakaopay.com 송금코드 뒤에 금액을 붙인다.
 * (금액 × 2^19 를 16진수로 덧붙이는 방식. 공식 문서가 없는 방식이라 화면에서 금액도 함께 복사해 둔다)
 */
export function kakaoPayLink(code: string | null | undefined, amount?: number) {
  if (!code) return null;
  let url: string | null;
  try { const parsed = parsePaymentLink("kakao", code); url = parsed?.startsWith("https://") ? parsed : parsed ? `https://qr.kakaopay.com/${encodeURIComponent(parsed)}` : null; } catch { return null; }
  if (!url || amount == null || !Number.isSafeInteger(amount) || amount < 1) return url;
  const u = new URL(url);
  const segments = u.pathname.split("/").filter(Boolean);
  if (u.hostname !== "qr.kakaopay.com" || segments.length !== 1 || u.search) return url;
  return `https://qr.kakaopay.com/${segments[0]}${(amount * 524288).toString(16)}`;
}
