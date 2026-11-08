"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { MapPin, Navigation } from "@/components/icons";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { Card, EmptyState } from "@/components/ui/card";
import { DateFilter } from "@/components/map/date-filter";
import { directionsUrl } from "@/components/map/marker-sheet";
import { useTrip } from "@/components/trip/trip-provider";
import { CATEGORY_META } from "@/lib/constants";
import { formatDate } from "@/lib/date";
/** 지도를 띄울 수 없을 때(오프라인·API 키 없음) 보여주는 장소 목록 */
export function MarkerListView({ notice }: {
    notice: string;
}) {
    const translateUI = useTranslation();
    const { trip, markers, dateFilter } = useTrip();
    const visible = !dateFilter ? markers : dateFilter === "none" ? markers.filter((m) => !m.date_tag) : markers.filter((m) => m.date_tag === dateFilter);
    return (<TabPage>
      <PageHeader title={trip.name} back="/trips"/>
      <p className="mb-3 rounded-xl bg-accent/10 px-3 py-2 text-xs font-semibold text-accent">{translateUI(notice)}</p>
      <DateFilter />
      {translateUI(visible.length === 0 ? (<Card className="mt-3">
          <EmptyState icon={<MapPin className="h-8 w-8"/>} title={translateUI("장소가 없어요")}/>
        </Card>) : (<ul className="mt-3 overflow-hidden rounded-2xl bg-white ring-1 ring-border/60">
          {translateUI(visible.map((m) => {
                const meta = CATEGORY_META[m.category];
                return (<li key={m.id} className="flex min-h-[64px] items-center gap-3 border-b border-border/60 px-4 py-3 last:border-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] text-white" style={{ backgroundColor: meta.color }}>
                  <meta.icon weight="fill" className="h-5 w-5"/>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{translateUI(m.name)}</p>
                  <p className="truncate text-xs text-ink-muted">
                    {translateUI(meta.label)}
                    {translateUI(m.date_tag && ` · ${formatDate(m.date_tag, "M/d")}`)}
                    {translateUI(m.memo && ` · ${m.memo}`)}
                  </p>
                </div>
                <a href={directionsUrl(m)} target="_blank" rel="noreferrer" aria-label={translateUI("길찾기")} className="flex h-12 w-12 items-center justify-center text-secondary">
                  <Navigation className="h-5 w-5"/>
                </a>
              </li>);
            }))}
        </ul>))}
    </TabPage>);
}
