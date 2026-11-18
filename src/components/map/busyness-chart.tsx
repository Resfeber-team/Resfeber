"use client";
import { useEffect, useMemo, useState } from "react";
import { useLanguage, useTranslation } from "@/components/i18n/language-provider";
import { Users } from "@/components/icons";
import { cn } from "@/lib/utils";
import type { BusynessResponse } from "@/app/api/busyness/route";

/** 2024-01-01은 월요일 — 언어별 요일 이름을 Intl로 만든다 */
const weekdayNames = (lang: string, style: "short" | "long") =>
  Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(lang, { weekday: style, timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i))));
/** BestTime 하루는 06시에 시작 */
const hourOf = (i: number) => (i + 6) % 24;

const cache = new Map<string, Promise<BusynessResponse | null>>();
function load(placeId: string, name: string, address: string) {
  let p = cache.get(placeId);
  if (!p) {
    const qs = new URLSearchParams({ placeId, name, address });
    p = fetch(`/api/busyness?${qs.toString()}`)
      .then((r) => (r.ok ? (r.json() as Promise<BusynessResponse>) : null))
      .catch(() => null);
    p.then((v) => { if (!v) cache.delete(placeId); });
    cache.set(placeId, p);
    if (cache.size > 60) cache.delete(cache.keys().next().value as string);
  }
  return p;
}

/** 장소 현지 시각 기준 BestTime 요일(월=0)과 칸 번호 */
function localSlot(utcOffsetMinutes: number | null) {
  const offset = utcOffsetMinutes ?? -new Date().getTimezoneOffset();
  const local = new Date(Date.now() + offset * 60_000);
  const hour = local.getUTCHours();
  // 06시 이전은 전날 BestTime 하루에 속한다
  const weekday = (local.getUTCDay() + 6 + (hour < 6 ? 6 : 0)) % 7;
  return { day: weekday, index: (hour - 6 + 24) % 24 };
}

export function BusynessChart({ placeId, name, address, utcOffsetMinutes }: { placeId: string; name: string | null; address: string | null; utcOffsetMinutes: number | null }) {
  const t = useTranslation();
  const { language } = useLanguage();
  const shortDays = useMemo(() => weekdayNames(language, "short"), [language]);
  const longDays = useMemo(() => weekdayNames(language, "long"), [language]);
  const [data, setData] = useState<BusynessResponse | null | undefined>(undefined);
  const now = useMemo(() => localSlot(utcOffsetMinutes), [utcOffsetMinutes]);
  const [day, setDay] = useState(now.day);

  useEffect(() => {
    if (!name || !address) {
      setData(null);
      return;
    }
    let alive = true;
    setData(undefined);
    load(placeId, name, address).then((v) => alive && setData(v));
    return () => {
      alive = false;
    };
  }, [placeId, name, address]);

  if (data === undefined) return <div className="h-36 animate-pulse rounded-2xl bg-surface" />;
  if (!data || !data.configured || !data.available) return null;

  const values = data.week[day] ?? [];
  const empty = values.every((v) => v === 0);
  const isToday = day === now.day;
  const current = isToday ? values[now.index] : null;
  const level = current == null ? null : current >= 75 ? "많이 붐벼요" : current >= 45 ? "조금 붐벼요" : "한산해요";

  return (
    <section className="rounded-2xl bg-surface/60 p-3">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Users className="h-4 w-4 text-secondary" />
        {t("혼잡도")}
        {level && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">{t(`지금 ${level}`)}</span>}
        <span className="ml-auto text-[11px] font-normal text-ink-muted">{t("평소 기준")}</span>
      </div>
      <div className="no-scrollbar -mx-1 mt-2 flex gap-1 overflow-x-auto px-1">
        {shortDays.map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={day === i}
            onClick={() => setDay(i)}
            className={cn("min-h-9 min-w-9 rounded-full px-2 text-xs font-semibold", day === i ? "bg-primary text-white" : "bg-white text-ink-muted")}
          >
            {label}
          </button>
        ))}
      </div>
      {empty ? (
        <p className="py-6 text-center text-xs text-ink-muted">{t("휴무이거나 데이터가 없어요.")}</p>
      ) : (
        <div className="mt-3" role="img" aria-label={`${longDays[day]} · ${t("시간대별 혼잡도")}`}>
          <div className="flex h-20 items-end gap-[2px]">
            {values.map((v, i) => (
              <div
                key={i}
                className={cn("flex-1 rounded-t-sm", isToday && i === now.index ? "bg-primary" : "bg-primary/30")}
                style={{ height: `${Math.max(v, 3)}%` }}
                title={`${hourOf(i)}:00 · ${v}%`}
              />
            ))}
          </div>
          <div className="mt-1 flex text-[10px] tabular-nums text-ink-muted">
            {values.map((_, i) => (
              <span key={i} className="flex-1 text-center">
                {i % 3 === 0 ? hourOf(i) : ""}
              </span>
            ))}
          </div>
        </div>
      )}
      <p className="mt-1 text-right text-[10px] text-ink-muted">Data: BestTime</p>
    </section>
  );
}
