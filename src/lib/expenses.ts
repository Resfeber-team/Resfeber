import { format } from "date-fns";
import { computeBalances, expenseKrw, minimizeTransfers, type Transfer } from "@/lib/settlement";
import type { Expense, ExpenseCategory, ReceiptItem, Settlement } from "@/types/db";

export type Convert = (amount: number, from: string) => number;

/** 통화별 소수 자릿수 */
export const decimalsFor = (c: string) => (c === "JPY" || c === "KRW" || c === "VND" ? 0 : 2);

/** 지출이 속한 날짜 (spent_at 이 없던 기존 데이터는 기록 시각 기준) */
export function dayOf(e: Pick<Expense, "spent_at" | "created_at">) {
  return e.spent_at ?? format(new Date(e.created_at), "yyyy-MM-dd");
}

const CATEGORY_WORDS: [ExpenseCategory, RegExp][] = [
  [
    "transport",
    /택시|지하철|전철|버스|기차|열차|신칸센|KTX|스이카|파스모|이코카|교통|주유|렌트|렌터카|톨게이트|고속도로|주차|공항철도|리무진|페리|배편|taxi|uber|grab|train|metro|subway|bus|suica|pasmo|jr|rail|parking|タクシー|電車|駅|乗車|切符/i,
  ],
  [
    "ticket",
    /입장|티켓|입장권|박물관|미술관|전시|투어|유니버설|USJ|디즈니|전망대|온천|공연|테마파크|수족관|체험|ticket|museum|tour|admission|disney|universal|onsen|入場|チケット|美術館|博物館/i,
  ],
  [
    "shopping",
    /쇼핑|기념품|선물|돈키호테|면세|옷|유니클로|드럭|약국|마트|백화점|아울렛|화장품|다이소|무인양품|shop|store|mall|souvenir|gift|uniqlo|daiso|muji|ドン・キホーテ|ドラッグ|薬局|百貨店/i,
  ],
  [
    "food",
    /식당|밥|라멘|라면|스시|초밥|우동|소바|규동|돈카츠|야키니쿠|고기|이자카야|술|맥주|하이볼|카페|커피|디저트|빵|베이커리|편의점|아침|점심|저녁|야식|간식|분식|치킨|피자|버거|맥도날드|스타벅스|food|cafe|coffee|restaurant|dinner|lunch|breakfast|bar|beer|ramen|sushi|bakery|7-eleven|lawson|familymart|ラーメン|寿司|食堂|居酒屋|カフェ|珈琲|ローソン|ファミリーマート|セブン/i,
  ],
];

/** 내용으로 카테고리 추측 (못 찾으면 null) */
export function guessCategory(text: string): ExpenseCategory | null {
  const t = text.trim();
  if (!t) return null;
  for (const [c, re] of CATEGORY_WORDS) if (re.test(t)) return c;
  return null;
}

/** 큰 나머지 방식으로 정수 단위 배분 (합계가 정확히 amount 가 되도록) */
export function distribute(amount: number, weights: { user_id: string; weight: number }[], decimals = 0) {
  const valid = weights.filter((w) => w.weight > 0);
  const sum = valid.reduce((s, w) => s + w.weight, 0);
  if (!valid.length || sum <= 0) return [];
  const unit = 10 ** decimals;
  const totalUnits = Math.round(amount * unit);
  const raw = valid.map((w) => (totalUnits * w.weight) / sum);
  const floors = raw.map(Math.floor);
  let rest = totalUnits - floors.reduce((s, x) => s + x, 0);
  const order = raw.map((r, i) => ({ i, frac: r - floors[i] })).sort((a, b) => b.frac - a.frac);
  for (const { i } of order) {
    if (rest <= 0) break;
    floors[i] += 1;
    rest -= 1;
  }
  return valid.map((w, i) => ({
    user_id: w.user_id,
    amount: floors[i] / unit,
    weight: w.weight,
  }));
}

/**
 * 항목별 나누기: 각 항목을 담당자끼리 1/N 하고,
 * 항목 합계와 총액의 차이(세금·봉사료·할인)는 각자 항목 금액 비율대로 나눈다.
 */
export function splitItemized(total: number, items: ReceiptItem[], fallback: string[], decimals = 0) {
  const perUser = new Map<string, number>();
  for (const it of items) {
    const ids = it.user_ids && it.user_ids.length ? it.user_ids : fallback;
    if (!ids.length || !(it.price > 0)) continue;
    ids.forEach((id) => perUser.set(id, (perUser.get(id) ?? 0) + it.price / ids.length));
  }
  if (!perUser.size)
    return distribute(
      total,
      fallback.map((id) => ({ user_id: id, weight: 1 })),
      decimals,
    );
  return distribute(
    total,
    Array.from(perUser, ([user_id, weight]) => ({ user_id, weight })),
    decimals,
  );
}

export type DayGroup = { day: string; items: Expense[]; totalKrw: number };

export type ExpenseStats = {
  totalKrw: number;
  /** 여행 통화로 쓴 금액 합계 */
  totalLocal: number;
  hasOtherCurrency: boolean;
  byDay: Map<string, number>;
  byCategory: { category: ExpenseCategory; krw: number }[];
  perPerson: { id: string; paid: number; share: number }[];
  myShare: number;
  myPaid: number;
  balances: Map<string, number>;
  transfers: Transfer[];
  /** 지출별 원화 환산액과 내 몫 */
  krwOf: Map<string, number>;
  myShareOf: Map<string, number>;
};

export function computeExpenseStats(opts: {
  expenses: Expense[];
  settlements: Settlement[];
  memberIds: string[];
  meId: string;
  tripCurrency: string;
  convert: Convert;
}): ExpenseStats {
  const { expenses, settlements, memberIds, meId, tripCurrency, convert } = opts;
  let totalKrw = 0;
  let totalLocal = 0;
  let hasOtherCurrency = false;
  let myShare = 0;
  let myPaid = 0;
  const byDay = new Map<string, number>();
  const cat = new Map<ExpenseCategory, number>();
  const paid = new Map<string, number>(memberIds.map((id) => [id, 0]));
  const share = new Map<string, number>(memberIds.map((id) => [id, 0]));
  const krwOf = new Map<string, number>();
  const myShareOf = new Map<string, number>();

  for (const e of expenses) {
    const krw = expenseKrw(e, convert);
    krwOf.set(e.id, krw);
    totalKrw += krw;
    if (e.currency === tripCurrency) totalLocal += Number(e.amount);
    else hasOtherCurrency = true;
    const day = dayOf(e);
    byDay.set(day, (byDay.get(day) ?? 0) + krw);
    cat.set(e.category, (cat.get(e.category) ?? 0) + krw);
    paid.set(e.paid_by, (paid.get(e.paid_by) ?? 0) + krw);
    if (e.paid_by === meId) myPaid += krw;

    const splits = e.expense_splits ?? [];
    const sum = splits.reduce((s, x) => s + Number(x.amount), 0);
    let mine = 0;
    if (sum > 0) {
      for (const s of splits) {
        const v = (Number(s.amount) / sum) * krw;
        share.set(s.user_id, (share.get(s.user_id) ?? 0) + v);
        if (s.user_id === meId) mine = v;
      }
    }
    myShareOf.set(e.id, mine);
    myShare += mine;
  }

  const balances = computeBalances(memberIds, expenses, settlements, convert);
  const byCategory = Array.from(cat, ([category, krw]) => ({
    category,
    krw,
  })).sort((a, b) => b.krw - a.krw);
  const perPerson = Array.from(new Set([...memberIds, ...Array.from(paid.keys())]))
    .map((id) => ({ id, paid: paid.get(id) ?? 0, share: share.get(id) ?? 0 }))
    .sort((a, b) => b.paid - a.paid);

  return {
    totalKrw,
    totalLocal,
    hasOtherCurrency,
    byDay,
    byCategory,
    perPerson,
    myShare,
    myPaid,
    balances,
    transfers: minimizeTransfers(balances),
    krwOf,
    myShareOf,
  };
}

export type OwnerFilter = "all" | "paid" | "involved";

export function filterExpenses(
  list: Expense[],
  f: {
    owner: OwnerFilter;
    category: ExpenseCategory | null;
    day: string | null;
    query: string;
  },
  meId: string,
  memberName: (id: string) => string,
) {
  const q = f.query.trim().toLowerCase();
  return list.filter((e) => {
    if (f.owner === "paid" && e.paid_by !== meId) return false;
    if (f.owner === "involved" && e.paid_by !== meId && !e.expense_splits?.some((s) => s.user_id === meId)) return false;
    if (f.category && e.category !== f.category) return false;
    if (f.day && dayOf(e) !== f.day) return false;
    if (q) {
      const hay = [e.description ?? "", e.receipt?.merchant ?? "", memberName(e.paid_by), String(e.amount)].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/** 날짜 내림차순 묶음 (같은 날은 최근 기록 먼저) */
export function groupByDay(list: Expense[], krwOf: Map<string, number>): DayGroup[] {
  const map = new Map<string, Expense[]>();
  for (const e of list) {
    const d = dayOf(e);
    const arr = map.get(d);
    if (arr) arr.push(e);
    else map.set(d, [e]);
  }
  return Array.from(map, ([day, items]) => ({
    day,
    items: items.sort((a, b) => b.created_at.localeCompare(a.created_at)),
    totalKrw: items.reduce((s, e) => s + (krwOf.get(e.id) ?? 0), 0),
  })).sort((a, b) => b.day.localeCompare(a.day));
}

/** 큰 금액 축약 표기 (차트 라벨용): 1.2만, 34만, 1.1억 */
export function compactKrw(v: number) {
  const n = Math.round(v);
  if (n >= 1e8) return `${(n / 1e8).toFixed(n >= 1e9 ? 0 : 1).replace(/\.0$/, "")}억`;
  if (n >= 1e4) return `${(n / 1e4).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, "")}만`;
  return n.toLocaleString("ko-KR");
}
