"use client";
import { useTranslation } from "@/components/i18n/language-provider";
/* eslint-disable @next/next/no-img-element */
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { ChevronDown, Clock, ExternalLink, Globe, Phone, Star, Users } from "@/components/icons";
import { usePlaceDetails } from "@/hooks/use-place-details";
import { OPEN_STATE_META, stateNow } from "@/lib/opening-hours";
import { cn } from "@/lib/utils";
import { BusynessChart } from "@/components/map/busyness-chart";
const PlacePhotoViewer=dynamic(()=>import("@/components/map/place-photo-viewer").then(m=>m.PlacePhotoViewer),{ssr:false});
export function OpenStateBadge({ state, minutesLeft }: {
    state: keyof typeof OPEN_STATE_META;
    minutesLeft?: number;
}) {
    const translateUI = useTranslation();
    const meta = OPEN_STATE_META[state];
    return (<span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold", meta.className)}>
      {translateUI(meta.label)}
      {translateUI(state === "closing_soon" && minutesLeft != null && ` · ${minutesLeft}분 남음`)}
    </span>);
}
export function PlaceDetailsSection({ placeId }: {
    placeId: string | null;
}) {
    const translateUI = useTranslation();
    const [attempt, setAttempt] = useState(0);
    const details = usePlaceDetails(placeId, { attempt });
    const [showHours, setShowHours] = useState(false);
    const [photo,setPhoto]=useState<number|null>(null);
    const reviewRef=useRef<HTMLElement>(null);
    if (!placeId)
        return null;
    if (!details)
        return <div className="h-20 animate-pulse rounded-2xl bg-surface"/>;
    if (details.unavailable)
        return (<div role="alert" className="space-y-2 rounded-xl bg-fill p-4">
        <p className="text-sm">{translateUI("장소 상세를 불러오지 못했어요.")}</p>
        <button type="button" className="min-h-11 text-sm font-semibold text-primary" onClick={() => setAttempt((n) => n + 1)}>{translateUI("다시 시도")}</button>
      </div>);
    const closedForGood = details.businessStatus === "CLOSED_PERMANENTLY";
    const now = closedForGood ? { state: "closed" as const } : stateNow(details.periods, details.utcOffsetMinutes);
    return (<section className="flex flex-col gap-3">
      {translateUI(details.photos.length > 0 && (<div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
          {translateUI(details.photos.map((src,index) => (<button type="button" key={src} onClick={()=>setPhoto(index)} aria-label={translateUI("사진 크게 보기")} className="h-32 w-44 shrink-0 overflow-hidden rounded-xl"><img src={details.thumbnails[index]??src} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async"/></button>)))}
        </div>))}
      <div className="flex flex-wrap items-center gap-2">
        <OpenStateBadge {...now}/>
        {translateUI(closedForGood && <span className="text-xs font-bold text-danger">{translateUI("폐업")}</span>)}
        {translateUI(details.rating != null && (<button type="button" onClick={()=>reviewRef.current?.scrollIntoView({block:"nearest"})} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold">
            <Star weight="fill" className="h-4 w-4 text-accent"/>
            {translateUI(details.rating.toFixed(1))}
            <span className="text-xs text-ink-muted">({translateUI(details.userRatingCount?.toLocaleString() ?? 0)}) · {translateUI("리뷰 보기")}</span>
          </button>))}
      </div>

      {translateUI(details.weekdayDescriptions.length > 0 && (<div className="rounded-2xl bg-surface/60">
          <button type="button" onClick={() => setShowHours((v) => !v)} className="flex min-h-touch w-full items-center gap-2 px-3 text-sm font-semibold">
            <Clock className="h-4 w-4 text-secondary"/>{translateUI("영업시간")}<ChevronDown className={cn("ml-auto h-4 w-4 transition-transform", showHours && "rotate-180")}/>
          </button>
          {translateUI(showHours && (<ul className="px-3 pb-3 text-sm text-ink-muted">
              {translateUI(details.weekdayDescriptions.map((d) => (<li key={d} className="py-0.5">
                  {translateUI(d)}
                </li>)))}
            </ul>))}
        </div>))}

      {!closedForGood && <BusynessChart placeId={placeId} name={details.name} address={details.address} utcOffsetMinutes={details.utcOffsetMinutes}/>}

      <section ref={reviewRef} className="border-t border-border pt-4">
        <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">{translateUI("Google 리뷰")}</h3>{details.googleMapsURI&&<a className="text-xs font-medium text-primary" target="_blank" rel="noreferrer" href={`${details.googleMapsURI}${details.googleMapsURI.includes("?")?"&":"?"}reviews=1`}>{translateUI("전체 리뷰")}</a>}</div>
        {details.reviews.length? <div className="divide-y divide-border">{details.reviews.map((review,index)=><article key={index} className="py-3 first:pt-0"><div className="flex items-center justify-between gap-2 text-sm"><span className="truncate font-semibold">{review.authorURI?<a href={review.authorURI} target="_blank" rel="noreferrer">{review.author}</a>:review.author}</span><span className="shrink-0 text-xs text-ink-muted">{review.relativeTime}</span></div><p className="my-1 flex items-center gap-1 text-xs font-semibold"><Star className="h-3 w-3 text-warning" weight="fill"/>{review.rating ?? "—"}</p><p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{review.text}</p></article>)}</div>:<p className="text-sm text-ink-muted">{translateUI("제공된 리뷰가 없어요. Google 지도에서 더 확인할 수 있어요.")}</p>}
      </section>
      {photo!==null&&<PlacePhotoViewer photos={details.photos} authors={details.photoAuthors} index={photo} onIndex={setPhoto} onClose={()=>setPhoto(null)}/>}
      <div className="flex flex-wrap gap-2 text-sm">
        {translateUI(details.googleMapsURI && (<a href={details.googleMapsURI} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-1 rounded-full bg-surface px-3 font-semibold text-primary">
            <Users className="h-4 w-4"/>{translateUI("혼잡도 보기")}<ExternalLink className="h-3 w-3"/>
          </a>))}
        {translateUI(details.websiteURI && (<a href={details.websiteURI} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-1 rounded-full bg-surface px-3 font-semibold text-primary">
            <Globe className="h-4 w-4"/>{translateUI("웹사이트")}</a>))}
        {translateUI(details.phone && (<a href={`tel:${details.phone}`} className="inline-flex h-10 items-center gap-1 rounded-full bg-surface px-3 font-semibold text-primary">
            <Phone className="h-4 w-4"/>{translateUI("전화")}</a>))}
      </div>
    </section>);
}
