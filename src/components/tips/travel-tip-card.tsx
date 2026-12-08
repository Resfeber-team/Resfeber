"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { Lightbulb, X } from "@/components/icons";
import { useTranslation } from "@/components/i18n/language-provider";
import { useTrip } from "@/components/trip/trip-provider";
import { useTravelTips } from "@/hooks/use-travel-tips";
import { tipsForTrip } from "@/lib/travel-tips";

const FADE = { duration: 0.16, ease: [0.32, 0.72, 0, 1] } as const;

/** 아직 숨기지 않은 꿀팁을 하나씩 보여 주는 카드. 설정에서 끌 수 있다. */
export function TravelTipCard({ className }: { className?: string }) {
  const translateUI = useTranslation();
  const { trip } = useTrip();
  const { enabled, dismissed, setEnabled } = useTravelTips();
  const tips = useMemo(() => tipsForTrip(trip).filter((t) => !dismissed.includes(t.id)), [trip, dismissed]);
  // 날짜마다 다른 팁부터 시작
  const [offset, setOffset] = useState(() => Math.floor(Date.now() / 86_400_000));
  const tip = tips.length ? tips[offset % tips.length] : null;

  return (<AnimatePresence initial={false} mode="wait">
      {enabled && tip && (<motion.aside key={tip.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE} className={`relative rounded-3xl bg-amber-50 p-4 pr-11 ring-1 ring-amber-200/70 ${className ?? ""}`}>
          <p className="flex items-center gap-1.5 text-xs font-bold text-amber-700"><Lightbulb className="h-3.5 w-3.5"/>{translateUI("여행 꿀팁")}</p>
          <p className="mt-1.5 text-[15px] font-bold leading-snug">{translateUI(tip.title)}</p>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">{translateUI(tip.body)}</p>
          <div className="mt-2.5 flex gap-3 text-xs font-semibold">
            {tips.length > 1 && <button type="button" className="min-h-8 text-amber-700" onClick={() => setOffset((o) => o + 1)}>{translateUI("다음 팁")}</button>}
            <Link href={`/trips/${trip.id}/more/tips`} className="flex min-h-8 items-center text-ink-muted">{translateUI("전체 보기")}</Link>
          </div>
          <button type="button" aria-label={translateUI("꿀팁 카드 닫기")} className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full text-ink-subtle hover:bg-amber-100/70" onClick={() => { setEnabled(false); toast(translateUI("꿀팁 카드를 껐어요. 설정에서 다시 켤 수 있어요.")); }}>
            <X className="h-4 w-4"/>
          </button>
        </motion.aside>)}
    </AnimatePresence>);
}
