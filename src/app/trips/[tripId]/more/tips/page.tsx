"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { useTrip } from "@/components/trip/trip-provider";
import { Lightbulb } from "@/components/icons";
import { TIP_GROUPS, tipsForTrip, type TravelTip } from "@/lib/travel-tips";

export default function TipsPage() {
  const translateUI = useTranslation();
  const { trip } = useTrip();
  const tips = tipsForTrip(trip);
  const groups = (Object.keys(TIP_GROUPS) as TravelTip["group"][]).filter((g) => tips.some((t) => t.group === g));
  return (<TabPage>
      <PageHeader title={translateUI("여행 꿀팁")} back={`/trips/${trip.id}/more`}/>
      <div className="flex flex-col gap-6">
        {groups.map((group) => (<section key={group} className="animate-fade-in">
            <h2 className="mb-2 text-sm font-bold text-ink-muted">{translateUI(TIP_GROUPS[group])}</h2>
            <ul className="overflow-hidden rounded-3xl bg-white shadow-card">
              {tips.filter((t) => t.group === group).map((tip) => (<li key={tip.id} className="flex gap-3 border-b border-border/70 p-4 last:border-0">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><Lightbulb className="h-4 w-4"/></span>
                  <span className="min-w-0">
                    <span className="block font-bold leading-snug">{translateUI(tip.title)}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-ink-muted">{translateUI(tip.body)}</span>
                  </span>
                </li>))}
            </ul>
          </section>))}
      </div>
    </TabPage>);
}
