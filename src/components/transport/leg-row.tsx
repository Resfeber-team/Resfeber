"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { Bus, Car, Footprints } from "@/components/icons";
import { FareLabel } from "@/components/transport/fare-label";
import type { TransportLeg,TravelMode } from "@/types/db";
import type { Fare } from "@/lib/transport-fares";
export const MODE_META:Record<TravelMode,{label:string;icon:typeof Bus;color:string}>={walk:{label:"도보",icon:Footprints,color:"#10B981"},transit:{label:"대중교통",icon:Bus,color:"#6366F1"},taxi:{label:"택시",icon:Car,color:"#F59E0B"}};
function legFare(mode:TravelMode,cost:number|null,currency:string,fare?:Fare):Fare{return fare??{amount:mode==="walk"?0:cost!=null&&cost>0?cost:null,currency,source:mode==="walk"?"free":cost!=null&&cost>0?"estimate":"unknown"};}
export function LegRow({leg,currency,showRoute=true}:{leg:TransportLeg;currency:string;showRoute?:boolean}){
 const t=useTranslation(),meta=MODE_META[leg.mode],Icon=meta.icon;const fare=legFare(leg.mode,leg.cost,currency,leg.fare);
 return <section className="min-w-0 border-b border-border pb-4 last:border-0"><div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fill" style={{color:meta.color}}><Icon className="h-4 w-4"/></span><div className="min-w-0 flex-1">{showRoute&&<p className="text-sm font-semibold">{leg.from.name} → {leg.to.name}</p>}<p className="mt-1 text-xs text-ink-muted">{t(meta.label)} · {t(`${leg.durationMin}분`)} · {(leg.distanceM/1000).toFixed(1)}km</p><p className="mt-1 text-sm font-semibold"><FareLabel fare={fare}/></p>{leg.routeAvailable===false&&<p className="mt-1 text-xs text-ink-muted">{t("경로 조회 전 거리 기준 참고값 · 실제 운행 확인 필요")}</p>}{leg.lines.length>0&&<p className="mt-1 text-xs text-primary">{leg.lines.join(" → ")}</p>}</div></div>
 <div className="mt-3 divide-y divide-border rounded-xl bg-fill/70 px-3">{leg.alternatives.map(a=><div key={a.mode} className="flex items-center justify-between gap-2 py-2 text-xs"><span className="shrink-0 font-medium">{t(MODE_META[a.mode].label)}</span><span className="text-right"><FareLabel fare={legFare(a.mode,a.cost,currency,a.fare)}/></span></div>)}</div>
 {leg.steps&&leg.steps.length>0&&<details className="mt-2 text-xs"><summary className="min-h-11 cursor-pointer py-3 font-medium">{t("승차 구간별 요금")}</summary><ul className="space-y-3">{leg.steps.map((s,i)=><li key={i}><div className="flex justify-between gap-2"><span>{s.line??t(s.mode==="WALK"?"도보":s.mode==="DRIVE"?"택시":"대중교통")}</span><FareLabel fare={s.fare}/></div>{s.fare.basis&&<p className="mt-1 text-[11px] leading-relaxed text-ink-muted">{t(s.fare.basis)}</p>}</li>)}</ul></details>}
 {fare.basis&&<p className="mt-2 text-[11px] leading-relaxed text-ink-muted">{t(fare.basis)} {fare.sourceURL&&<a href={fare.sourceURL} target="_blank" rel="noreferrer" className="underline">{t("요금 기준")}</a>}</p>}
 </section>;
}
