"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ForkKnife } from "@/components/icons";
import { useTranslation } from "@/components/i18n/language-provider";
import { useTrip } from "@/components/trip/trip-provider";
import { BottomSheet } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { formatDate } from "@/lib/date";
import { MEALS, mealPreferences, mealsForDay, type Meal } from "@/lib/meal-preferences";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const LABELS: Record<Meal, string> = { breakfast: "아침", lunch: "점심", dinner: "저녁" };

/** 일정 화면 머리의 식사 슬롯 버튼 (그날 설정 요약) + 설정 시트 */
export function MealPreferencesButton({ date, dayIndex }: { date: string; dayIndex: number }) {
  const t = useTranslation();
  const { trip } = useTrip();
  const [open, setOpen] = useState(false);
  const { meals, custom } = mealsForDay(trip, date);
  const summary = meals.length ? MEALS.filter((m) => meals.includes(m)).map((m) => t(LABELS[m])).join("·") : t("식사 칸 없음");
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("식사 슬롯 설정")}
        className={cn("flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold active:scale-95", custom ? "bg-primary/10 text-primary" : "bg-fill text-ink-muted")}
      >
        <ForkKnife className="h-4 w-4" />
        {summary}
      </button>
      <BottomSheet open={open} onOpenChange={setOpen} title={t("식사 슬롯")} description={t("날마다 필요한 끼니만 표시해요.")}>
        <MealPreferences date={date} dayIndex={dayIndex} />
      </BottomSheet>
    </>
  );
}

export function MealPreferences({ date, dayIndex }: { date: string; dayIndex: number }) {
  const t = useTranslation();
  const { trip, refreshTrip } = useTrip();
  const base = mealPreferences(trip);
  const day = mealsForDay(trip, date);
  const [dayMeals, setDayMeals] = useState<Meal[]>(day.meals);
  const [baseEnabled, setBaseEnabled] = useState(base.enabled);
  const [baseMeals, setBaseMeals] = useState<Meal[]>(base.meals);
  const [saving, setSaving] = useState<"day" | "base" | null>(null);

  // 다른 멤버가 바꾼 값 반영
  const dayKey = day.meals.join(",") + (day.custom ? "!" : "");
  const baseKey = `${base.enabled}:${base.meals.join(",")}`;
  useEffect(() => setDayMeals(day.meals), [dayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setBaseEnabled(base.enabled);
    setBaseMeals(base.meals);
  }, [baseKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveDay = async (meals: Meal[] | null) => {
    if (saving) return;
    setSaving("day");
    const prev = dayMeals;
    if (meals) setDayMeals(meals);
    const { error } = await createClient().rpc("set_day_meals", { tid: trip.id, day: date, meals });
    if (error) {
      setDayMeals(prev);
      toast.error(t("식사 슬롯 설정을 저장하지 못했어요."));
    } else {
      await refreshTrip();
    }
    setSaving(null);
  };

  const saveBase = async (enabled: boolean, meals: Meal[]) => {
    if (saving) return;
    setSaving("base");
    const prev = { enabled: baseEnabled, meals: baseMeals };
    setBaseEnabled(enabled);
    setBaseMeals(meals);
    const { error } = await createClient().rpc("set_meal_preferences", { tid: trip.id, enabled, meals });
    if (error) {
      setBaseEnabled(prev.enabled);
      setBaseMeals(prev.meals);
      toast.error(t("식사 슬롯 설정을 저장하지 못했어요."));
    } else {
      await refreshTrip();
    }
    setSaving(null);
  };

  const toggle = (list: Meal[], meal: Meal) => (list.includes(meal) ? list.filter((m) => m !== meal) : [...list, meal]);

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="meal-day">
        <div className="flex items-baseline justify-between gap-3">
          <h3 id="meal-day" className="text-[15px] font-semibold">
            {t("Day {0} · {1}").replace("{0}", String(dayIndex + 1)).replace("{1}", formatDate(date, "M.d (EEE)"))}
          </h3>
          {day.custom ? (
            <button type="button" disabled={Boolean(saving)} onClick={() => saveDay(null)} className="min-h-9 text-xs font-semibold text-primary disabled:opacity-50">
              {t("기본값으로 되돌리기")}
            </button>
          ) : (
            <span className="text-xs text-ink-muted">{t("기본값 사용 중")}</span>
          )}
        </div>
        <MealButtons value={dayMeals} disabled={saving === "day"} onToggle={(m) => saveDay(toggle(dayMeals, m))} />
        <p className="mt-2 text-xs text-ink-muted">{t("이 날만 바뀌어요. 끼니를 모두 끄면 이 날은 식사 칸이 없어요.")}</p>
      </section>

      <section aria-labelledby="meal-base" className="border-t border-border/70 pt-5">
        <div className="flex min-h-11 items-center justify-between gap-4">
          <div>
            <h3 id="meal-base" className="text-[15px] font-semibold">
              {t("모든 날 기본값")}
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">{t("따로 정하지 않은 날에 적용돼요.")}</p>
          </div>
          <Switch aria-labelledby="meal-base" checked={baseEnabled} disabled={saving === "base"} onCheckedChange={(v) => saveBase(v, baseMeals)} />
        </div>
        {baseEnabled && <MealButtons value={baseMeals} disabled={saving === "base"} onToggle={(m) => saveBase(true, toggle(baseMeals, m))} />}
      </section>

      <p className="text-xs leading-relaxed text-ink-muted">{t("이미 등록한 식당은 설정을 꺼도 유지돼요. 함께 여행하는 멤버 모두에게 적용돼요.")}</p>
    </div>
  );
}

function MealButtons({ value, disabled, onToggle }: { value: Meal[]; disabled: boolean; onToggle: (m: Meal) => void }) {
  const t = useTranslation();
  return (
    <div className="mt-3 grid grid-cols-3 gap-2">
      {MEALS.map((meal) => {
        const on = value.includes(meal);
        return (
          <button
            key={meal}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onToggle(meal)}
            className={cn("min-h-12 rounded-xl text-sm font-semibold transition-colors disabled:opacity-60", on ? "bg-ink text-white" : "bg-fill text-ink-muted")}
          >
            {t(LABELS[meal])}
          </button>
        );
      })}
    </div>
  );
}
