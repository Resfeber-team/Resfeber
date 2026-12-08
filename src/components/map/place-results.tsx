"use client";
import { useTranslation } from "@/components/i18n/language-provider";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { useMap } from "@vis.gl/react-google-maps";
import { ImageSquare, Navigation, Plus, Star, X } from "@/components/icons";
import { distanceM, formatDistance } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { distanceFrom, priceLabel, type FoundPlace } from "@/components/map/place-search";
type Props = {
    /** 거리 기준점 (검색한 시점의 지도 중심) */
    origin?: {
        lat: number;
        lng: number;
    } | null;
    places: FoundPlace[];
    label: string;
    active: number;
    onActive: (i: number) => void;
    onClose: () => void;
    onSave: (p: FoundPlace) => void;
    onDirections: (p: FoundPlace) => void;
    onDetails: (p: FoundPlace) => void;
};
/** 검색 결과 가로 카드 (스와이프하면 지도도 함께 이동) */
export function PlaceResults({ origin, places, label, active, onActive, onClose, onSave, onDirections, onDetails }: Props) {
    const translateUI = useTranslation();
    const map = useMap();
    const scroller = useRef<HTMLDivElement>(null);
    const programmatic = useRef(false);
    const userScroll=useRef(false);
    const scrollTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
    useEffect(()=>()=>{if(scrollTimer.current)clearTimeout(scrollTimer.current);},[]);
    useEffect(() => {
        if(userScroll.current){userScroll.current=false;return;}
        const el = scroller.current?.children[active] as HTMLElement | undefined;
        if (!el || !scroller.current)
            return;
        programmatic.current = true;
        scroller.current.scrollTo({ left: el.offsetLeft - 16, behavior: "smooth" });
        const t = setTimeout(() => (programmatic.current = false), 450);
        return () => clearTimeout(t);
    }, [active]);
    const onScroll = () => {
      if(programmatic.current)return;
      if(scrollTimer.current)clearTimeout(scrollTimer.current);
      scrollTimer.current=setTimeout(()=>{
        const el=scroller.current;if(!el)return;
        const mid=el.scrollLeft+el.clientWidth/2;
        let best=0,distance=Infinity;
        Array.from(el.children).forEach((child,index)=>{const card=child as HTMLElement;const d=Math.abs(card.offsetLeft+card.clientWidth/2-mid);if(d<distance){distance=d;best=index;}});
        if(best!==active){userScroll.current=true;onActive(best);}
      },100);
    };
    const center = map?.getCenter();
    return (<motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: "spring", stiffness: 420, damping: 36 }} className="pointer-events-none fixed inset-x-0 lg:left-[var(--side-w)] bottom-nav-offset z-20 mx-auto max-w-lg">
      <div className="pointer-events-auto mb-2 flex items-center justify-between px-4">
        <span className="glass rounded-full px-3 py-1.5 text-[13px] font-bold shadow-float ring-1 ring-black/5">
          {translateUI(places.length > 1 ? `'${label}' ${places.length}곳` : label)}
        </span>
        <button type="button" aria-label={translateUI("검색 결과 닫기")} onClick={onClose} className="glass flex h-9 w-9 items-center justify-center rounded-full shadow-float ring-1 ring-black/5">
          <X className="h-4 w-4"/>
        </button>
      </div>
      {translateUI(places.length === 0 ? (<div className="pointer-events-auto mx-4 rounded-3xl bg-white p-5 text-center text-sm text-ink-muted shadow-float">{translateUI("검색 결과가 없어요. 지도를 옮기거나 다른 검색어를 써 보세요.")}</div>) : (<div ref={scroller} onScroll={onScroll} className="no-scrollbar pointer-events-auto flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1">
          {translateUI(places.map((p, i) => {
                const d = origin ? distanceM(origin, p) : distanceFrom(center, p);
                const price = priceLabel(p.priceLevel);
                return (<article key={p.id} className={cn("flex w-[86%] shrink-0 snap-center gap-3 rounded-2xl border border-border/60 bg-white p-3 shadow-[0_4px_20px_rgba(15,23,42,0.10)]", places.length === 1 && "w-full", i === active ? "" : "opacity-90")}>
                <div onClick={() => onDetails(p)} role="button" tabIndex={0} onKeyDown={e => {if(e.key === "Enter" || e.key === " "){e.preventDefault();onDetails(p);}}} aria-label={translateUI("장소 사진과 상세 보기")} className="relative h-[104px] w-[96px] shrink-0 cursor-pointer overflow-hidden rounded-xl bg-fill">
                  {translateUI(p.photoUrl ? (<img src={p.photoUrl} alt="" className="h-full w-full object-cover" loading="lazy"/>) : (<div className="flex h-full w-full items-center justify-center text-ink-subtle">
                      <ImageSquare className="h-7 w-7"/>
                    </div>))}
                  {translateUI(places.length > 1 && (<span className="absolute left-1.5 top-1.5 rounded-full bg-ink/80 px-1.5 text-[11px] font-bold text-white tabular">{translateUI(i + 1)}</span>))}
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <button type="button" onClick={() => {
                        onActive(i);
                        onDetails(p);
                    }} className="min-h-11 text-left text-[15px] font-bold tracking-tight">
                    <span className="line-clamp-2">{translateUI(p.name)}</span>
                    <span className="block text-[11px] font-medium text-primary">{translateUI("상세 정보 보기")}</span>
                  </button>
                  <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-ink-muted">
                    {translateUI(p.rating != null && (<>
                        <Star weight="fill" className="h-3.5 w-3.5 text-warning"/>
                        <span className="font-bold text-ink">{translateUI(p.rating.toFixed(1))}</span>
                        {translateUI(p.ratingCount != null && <span>({translateUI(p.ratingCount.toLocaleString())})</span>)}
                        <span className="text-ink-subtle">·</span>
                      </>))}
                    <span className="truncate">{translateUI(p.typeLabel ?? "장소")}</span>
                  </p>
                  <p className="mt-0.5 truncate text-[12px] text-ink-subtle">
                    {translateUI([d != null ? formatDistance(d) : null, price, p.address].filter(Boolean).join(" · "))}
                  </p>
                  <div className="mt-auto flex gap-1.5 pt-2">
                    <button type="button" onClick={(e) => {
                        e.stopPropagation();
                        onDirections(p);
                    }} className="press flex h-9 flex-1 items-center justify-center gap-1 rounded-xl bg-primary text-[13px] font-bold text-white">
                      <Navigation weight="fill" className="h-4 w-4"/>{translateUI("길찾기")}</button>
                    <button type="button" onClick={(e) => {
                        e.stopPropagation();
                        onSave(p);
                    }} className="press flex h-9 flex-1 items-center justify-center gap-1 rounded-xl bg-primary/[0.08] text-[13px] font-bold text-primary">
                      <Plus className="h-4 w-4"/>{translateUI("저장")}</button>
                  </div>
                </div>
              </article>);
            }))}
        </div>))}
    </motion.div>);
}
