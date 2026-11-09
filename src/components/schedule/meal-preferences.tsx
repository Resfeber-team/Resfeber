"use client";
import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { useTranslation } from "@/components/i18n/language-provider";
import { useTrip } from "@/components/trip/trip-provider";
import { Switch } from "@/components/ui/switch";
import { createClient } from "@/lib/supabase/client";
import { MEALS, mealPreferences, type Meal } from "@/lib/meal-preferences";

const LABELS = { breakfast: "아침", lunch: "점심", dinner: "저녁" };
export function MealPreferences() {
  const t = useTranslation();
  const { trip, isOwner, refreshTrip } = useTrip();
  const id = useId();
  const preferences = mealPreferences(trip);
  const [enabled, setEnabled] = useState(preferences.enabled);
  const [meals, setMeals] = useState<Meal[]>(preferences.meals);
  const [saving, setSaving] = useState(false);
  useEffect(() => { setEnabled(preferences.enabled); setMeals(preferences.meals); }, [preferences.enabled, preferences.meals]);
  async function save(nextEnabled: boolean, nextMeals: Meal[]) {
    if (saving || !isOwner) return;
    setSaving(true);
    const { error } = await createClient().from("trips").update({ meal_slots_enabled: nextEnabled, meal_slots: nextMeals }).eq("id", trip.id).select("id").single();
    if (error) { setSaving(false); toast.error(t("식사 슬롯 설정을 저장하지 못했어요.")); return; }
    setEnabled(nextEnabled); setMeals(nextMeals);
    await refreshTrip();
    setSaving(false);
  }
  return <section className="my-4 rounded-2xl border border-border bg-white p-4" aria-labelledby={id}>
    <div className="flex items-center justify-between gap-4">
      <div><h2 id={id} className="text-sm font-bold">{t("식사 슬롯")}</h2><p className="mt-1 text-xs text-ink-muted">{t("여행방에 필요한 끼니만 표시해요.")}</p></div>
      <Switch aria-labelledby={id} checked={enabled} disabled={!isOwner || saving} onCheckedChange={value => void save(value, meals)} />
    </div>
    {enabled && <div className="mt-3 flex gap-2">{MEALS.map(meal => <button key={meal} type="button" aria-pressed={meals.includes(meal)} disabled={!isOwner || saving} onClick={() => void save(enabled, meals.includes(meal) ? meals.filter(x => x !== meal) : [...meals, meal])} className={`min-h-10 flex-1 rounded-xl text-sm font-semibold transition-colors disabled:opacity-60 ${meals.includes(meal) ? "bg-primary/10 text-primary" : "bg-surface text-ink-muted"}`}>{t(LABELS[meal])}</button>)}</div>}
    <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">{t("이미 등록한 식당은 설정을 꺼도 유지돼요.")}{!isOwner && ` ${t("소유자만 변경할 수 있어요.")}`}</p>
  </section>;
}
