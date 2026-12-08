"use client";
import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "@/components/icons";
import { useTranslation } from "@/components/i18n/language-provider";
import { useAssistantAvailable } from "@/hooks/use-assistant";

const AssistantChat = dynamic(() => import("@/components/assistant/assistant-chat").then((m) => m.AssistantChat), { ssr: false });
const FADE = { duration: 0.16, ease: [0.32, 0.72, 0, 1] } as const;

/** 홈(지도) 화면 오른쪽 버튼 묶음 맨 위의 여행 비서 버튼(다른 지도 버튼과 같은 52px 원형). 누르면 대화 모달이 열리고, 닫아도 대화는 남는다. */
export function AssistantFab() {
  const translateUI = useTranslation();
  const available = useAssistantAvailable();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  // 예전 /assistant 링크는 ?assistant=1 로 들어온다
  useEffect(() => {
    if (params.get("assistant") !== "1") return;
    setMounted(true);
    setOpen(true);
    router.replace(pathname, { scroll: false });
  }, [params, router, pathname]);
  const close = useCallback(() => setOpen(false), []);
  return (<>
      <AnimatePresence initial={false}>
        {available && (<motion.button key="assistant-fab" type="button" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }} transition={FADE} aria-haspopup="dialog" aria-label={translateUI("여행 비서")} title={translateUI("여행 비서")} onClick={() => { setMounted(true); setOpen(true); }} className="press flex h-[52px] w-[52px] items-center justify-center rounded-full bg-[#4F46E5] text-white shadow-[0_12px_28px_-10px_rgba(79,70,229,0.85)] ring-1 ring-white/20">
            <Sparkles className="h-6 w-6"/>
          </motion.button>)}
      </AnimatePresence>
      {mounted && <AssistantChat open={open} onClose={close}/>}
    </>);
}
