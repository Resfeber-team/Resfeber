"use client";
import {FARE_MODEL_VERSION} from "@/lib/transport-fares";
import {templateSummary} from "@/lib/transport-summary";
import { useTranslation } from "@/components/i18n/language-provider";
import { useCallback,useEffect,useRef,useState } from "react";
import { format } from "date-fns";
import { Loader2, RefreshCw, Sparkles, Ticket, TrainFront } from "@/components/icons";
import { toast } from "sonner";
import {Select} from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { BottomSheet } from "@/components/ui/sheet";
import { Money } from "@/components/money";
import { useTrip } from "@/components/trip/trip-provider";
import { LegRow } from "@/components/transport/leg-row";
import { useTransportSummaries } from "@/hooks/use-trip-data";
import { formatMoney } from "@/lib/constants";
import { formatDate } from "@/lib/date";
import type { ScheduleItem, TransportSummary, TravelMode } from "@/types/db";
function narrative(summary:TransportSummary,t:(value:string)=>string){const route=summary.route_json;return !route?"":route.unknownFares?t("일부 구간의 요금을 확인하지 못했어요. 구간별 요금을 확인해 주세요."):templateSummary(route.legs,summary.total_cost??0,summary.currency,route.passes,t);}
export function TransportSummaryCard({ date, items }: {
    date: string;
    items: ScheduleItem[];
}) {
    const translateUI = useTranslation();
    const { trip, markers } = useTrip();
    const { data: summaries, setData } = useTransportSummaries(trip.id);
    const [loading, setLoading] = useState(false);
    const [open, setOpen] = useState(false);
    const stored = summaries.find((s) => s.date === date) ?? null;
    const [modeOverride,setModeOverride]=useState<TravelMode|null>(null);
    const mode=modeOverride??stored?.route_json?.preferredMode??"transit";
    const summary = (stored?.route_json?.pricingVersion??0)>=3 && stored?.route_json?.fareModel===FARE_MODEL_VERSION && stored?.route_json?.preferredMode===mode ? stored : null;
    const linked = items.filter((i) => i.marker_id).length;
    const tagged = markers.filter((m) => m.date_tag === date).length;
    const canCompute = linked >= 2 || tagged >= 2;
    const autoAttempt=useRef("");
    const compute = useCallback(async (showDetails=true) => {
        setLoading(true);
        try {
            const res = await fetch("/api/transport", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tripId: trip.id, date,mode,force:showDetails }),
            });
            const data = await res.json();
            if (!res.ok)
                throw new Error(data.error ?? "계산하지 못했어요.");
            const saved = data.summary as TransportSummary;
            setData((prev) => [...prev.filter((s) => s.date !== date), saved]);
            if(showDetails)setOpen(true);
        }
        catch (e) {
            toast.error(translateUI(e instanceof Error ? e.message : "계산하지 못했어요."));
        }
        finally {
            setLoading(false);
        }
    },[trip.id,date,mode,setData,translateUI]);
    useEffect(()=>{if(!stored||((stored.route_json?.pricingVersion??0)>=3&&stored.route_json?.fareModel===FARE_MODEL_VERSION&&stored?.route_json?.preferredMode===mode)||!canCompute)return;const key=`${stored.id}:${mode}`;if(autoAttempt.current===key)return;autoAttempt.current=key;void compute(false);},[stored,canCompute,mode,compute]);
    return (<>
      <section className="mt-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-border/60">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-secondary">
            <TrainFront className="h-5 w-5"/>
          </span>
          <div className="flex-1">
            <p className="text-xs font-semibold text-ink-muted">{translateUI("예상 교통비")}</p>
            {translateUI(summary ? (summary.total_cost==null ? <p className="text-sm font-semibold">{translateUI("일부 요금 확인 필요")}</p> : <Money amount={summary.total_cost} currency={summary.currency} className="text-lg font-bold" krwClassName="text-xs font-semibold"/>) : (<p className="text-sm font-semibold text-ink-muted">{translateUI(canCompute ? "아직 계산 전이에요" : "장소를 2곳 이상 연결하면 계산할 수 있어요")}</p>))}
          </div>
          {translateUI(summary && (<Button variant="soft" size="sm" onClick={() => setOpen(true)}>{translateUI("상세 보기")}</Button>))}
        </div>
        {translateUI(summary?.route_json?.summary && <p className="mt-3 line-clamp-2 text-sm text-ink-muted">{narrative(summary,translateUI)}</p>)}
        <label className="mt-3 flex items-center justify-between gap-3 text-xs font-medium text-ink-muted">{translateUI("계산할 이동 수단")}<Select aria-label={translateUI("교통비 계산 수단")} className="h-10 w-40 text-sm" value={mode} onChange={e=>setModeOverride(e.target.value as TravelMode)} disabled={loading}><option value="transit">{translateUI("대중교통 위주")}</option><option value="taxi">{translateUI("택시")}</option><option value="walk">{translateUI("도보")}</option></Select></label>
        <Button variant={summary ? "ghost" : "secondary"} size="sm" className="mt-3 w-full" onClick={()=>compute()} disabled={!canCompute || loading}>
          {translateUI(loading ? <Loader2 className="animate-spin"/> : summary ? <RefreshCw /> : <Sparkles />)}
          {translateUI(loading ? "경로 계산 중…" : summary ? "다시 계산" : "교통비 계산하기")}
        </Button>
      </section>
      {translateUI(summary && <TransportDetailSheet open={open} onOpenChange={setOpen} summary={summary}/>)}
    </>);
}
export function TransportDetailSheet({ open, onOpenChange, summary }: {
    open: boolean;
    onOpenChange: (o: boolean) => void;
    summary: TransportSummary;
}) {
    const translateUI = useTranslation();
    const route = summary.route_json;
    return (<BottomSheet open={open} onOpenChange={onOpenChange} title={translateUI(`${formatDate(summary.date)} 교통비`)} description={translateUI(`${format(new Date(summary.created_at), "M/d HH:mm")} 계산`)}>
      {translateUI(route ? (<div className="flex flex-col gap-5">
          <div className="rounded-2xl bg-primary p-4 text-white">
            <p className="text-sm text-light">{translateUI("합계 · 이동 ")}{translateUI(route.totalDurationMin)}{translateUI("분")}</p>
            {summary.total_cost==null?<p className="text-xl font-bold">{translateUI("일부 요금 확인 필요")}</p>:<Money amount={summary.total_cost} currency={summary.currency} className="text-2xl font-bold" krwClassName="text-sm text-white/70"/>}
            <p className="mt-3 flex gap-2 text-sm leading-relaxed text-white/90">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent"/>
              {narrative(summary,translateUI)}
            </p>
          </div>

          <div className="flex flex-col gap-4">
            {translateUI(route.legs.map((leg, i) => (<LegRow key={i} leg={leg} currency={summary.currency}/>)))}
          </div>

          {translateUI(route.passes.length > 0 && (<div>
              <p className="mb-2 flex items-center gap-1 text-sm font-bold">
                <Ticket className="h-4 w-4 text-secondary"/>{translateUI("교통 패스 비교")}</p>
              <ul className="flex flex-col gap-2">
                {translateUI(route.passes.map((p) => (<li key={p.name} className="flex items-center gap-3 rounded-xl bg-surface px-4 py-3">
                    <div className="flex-1">
                      <p className="text-sm font-semibold">{translateUI(p.name)}</p>
                      <p className="text-xs text-ink-muted">{translateUI(p.note)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold">{translateUI(formatMoney(p.price, p.currency))}</p>
                      <p className={`text-xs font-bold ${p.saving > 0 ? "text-success" : "text-ink-muted"}`}>
                        {translateUI(p.saving > 0 ? `${formatMoney(p.saving, p.currency)} 절약` : `${formatMoney(-p.saving, p.currency)} 손해`)}
                      </p>
                    </div>
                  </li>)))}
              </ul>
              <p className="mt-1 text-[11px] text-ink-muted">{translateUI("패스 가격은 참고용이며 현지 사정에 따라 달라질 수 있어요.")}</p>
            </div>))}
        </div>) : (<p className="text-sm text-ink-muted">{translateUI("경로 정보가 없어요.")}</p>))}
    </BottomSheet>);
}
