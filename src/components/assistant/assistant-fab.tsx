"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "@/components/icons";
import { useTranslation } from "@/components/i18n/language-provider";
import { useAssistantAvailable } from "@/hooks/use-assistant";
import { cn } from "@/lib/utils";

const FADE = { duration: 0.16, ease: [0.32, 0.72, 0, 1] } as const;

/** 아래로 스크롤하는 동안 숨기고, 멈추거나 위로 올리면 다시 보인다. */
function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let idle = 0;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) > 6) setHidden(y > last && y > 40);
      last = y;
      clearTimeout(idle);
      idle = window.setTimeout(() => setHidden(false), 700);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); clearTimeout(idle); };
  }, []);
  return hidden;
}

function FabButton({ tripId, className }: { tripId: string; className?: string }) {
  const translateUI = useTranslation();
  return (<Link href={`/trips/${tripId}/assistant`} aria-label={translateUI("여행 비서")} className={cn("press flex h-[52px] items-center gap-1.5 rounded-full bg-[#4F46E5] pl-3.5 pr-4 text-[14px] font-bold text-white shadow-[0_12px_28px_-10px_rgba(79,70,229,0.85)] ring-1 ring-white/20", className)}>
      <Sparkles className="h-[18px] w-[18px]"/>{translateUI("여행 비서")}
    </Link>);
}

/** 지도 우측 버튼 묶음 안에 들어가는 비서 FAB */
export function AssistantFabInline({ tripId }: { tripId: string }) {
  const available = useAssistantAvailable();
  return (<AnimatePresence initial={false}>
      {available && (<motion.div key="assistant-fab" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }} transition={FADE}>
          <FabButton tripId={tripId}/>
        </motion.div>)}
    </AnimatePresence>);
}

/** 하단 고정 FAB 를 띄우는 탭 (지도는 자체 버튼 묶음에 포함, 하단 액션바가 있는 탭은 제외) */
const SHOWN = ["schedule", "more"];

export function AssistantFab({ tripId }: { tripId: string }) {
  const pathname = usePathname();
  const available = useAssistantAvailable();
  const hidden = useHideOnScroll();
  const parts = pathname.split("/");
  const visible = available && parts.length === 4 && SHOWN.includes(parts[3]) && !hidden;
  return (<AnimatePresence>
      {visible && (<motion.div key="assistant-fab" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }} transition={FADE} className="pointer-events-none fixed inset-x-0 lg:left-[var(--side-w)] bottom-nav-offset z-20 mx-auto flex max-w-lg justify-end px-4 pb-2 md:max-w-2xl lg:max-w-6xl print:hidden">
          <FabButton tripId={tripId} className="pointer-events-auto"/>
        </motion.div>)}
    </AnimatePresence>);
}
