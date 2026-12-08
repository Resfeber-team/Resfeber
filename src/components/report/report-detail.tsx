"use client";
import { forwardRef } from "react";
import { useTranslation } from "@/components/i18n/language-provider";
import { CATEGORY_META } from "@/lib/constants";
import { formatDate, formatRange } from "@/lib/date";
import { EXPENSE_CATEGORY_META } from "@/lib/settlement";
import type { ExpenseCategory, MarkerCategory } from "@/types/db";
import { BRAND } from "@/lib/brand";

export type ReportDetailDay = {
  date: string;
  index: number;
  entries: { id: string; time: string | null; name: string; category: MarkerCategory | null; address: string | null; memo: string | null }[];
};

type Props = {
  tripName: string;
  destination: string | null;
  start: string;
  end: string;
  memberCount: number;
  days: ReportDetailDay[];
  totalKrw: number;
  byExpense: { category: ExpenseCategory; krw: number }[];
};

const won = (v: number) => `${Math.round(v).toLocaleString("ko-KR")}원`;

/** PDF 2쪽부터 들어가는 상세 내용 (화면 밖에 그려서 이미지로 캡처한다) */
export const ReportDetail = forwardRef<HTMLDivElement, Props>(function ReportDetail(p, ref) {
  const t = useTranslation();
  return (
    <div ref={ref} aria-hidden className="pointer-events-none fixed left-[-10000px] top-0 w-[560px] bg-white text-[#1f2330]">
      <section data-pdf-block className="px-2 pb-4 pt-2">
        <p className="text-xs font-semibold text-[#6366F1]">{BRAND} · {t("여행 리포트")}</p>
        <h1 className="mt-1 text-2xl font-bold">{p.tripName}</h1>
        <p className="mt-1 text-sm text-[#5f6470]">
          {t(formatRange(p.start, p.end))}
          {p.destination ? ` · ${p.destination}` : ""} · {p.memberCount}{t("명")}
        </p>
      </section>

      {p.days.map((d) => (
        <section key={d.date} data-pdf-block className="px-2 pb-3">
          <div className="flex items-baseline gap-2 border-b border-[#e5e7eb] pb-1.5">
            <span className="text-base font-bold text-[#3730A3]">Day {d.index + 1}</span>
            <span className="text-sm text-[#5f6470]">{t(formatDate(d.date))}</span>
          </div>
          <ol className="mt-2 space-y-1.5">
            {d.entries.map((e) => (
              <li key={e.id} className="flex gap-3 text-sm">
                <span className="w-11 shrink-0 tabular-nums text-[#8a8f9c]">{e.time?.slice(0, 5) ?? ""}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">
                    {e.category ? `${CATEGORY_META[e.category].emoji} ` : ""}
                    {t(e.name)}
                  </span>
                  {e.address && <span className="block truncate text-xs text-[#8a8f9c]">{e.address}</span>}
                  {e.memo && <span className="block text-xs text-[#5f6470]">{e.memo}</span>}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ))}

      {p.byExpense.length > 0 && (
        <section data-pdf-block className="px-2 pb-4 pt-1">
          <div className="flex items-baseline justify-between border-b border-[#e5e7eb] pb-1.5">
            <span className="text-base font-bold text-[#3730A3]">{t("지출 요약")}</span>
            <span className="text-sm font-semibold">{t(won(p.totalKrw))}</span>
          </div>
          <ul className="mt-2 space-y-1 text-sm">
            {p.byExpense.map((x) => (
              <li key={x.category} className="flex justify-between">
                <span>
                  {EXPENSE_CATEGORY_META[x.category].emoji} {t(EXPENSE_CATEGORY_META[x.category].label)}
                </span>
                <span className="tabular-nums">{t(won(x.krw))}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
});
