"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useState } from "react";
import {useVisualViewport} from "@/hooks/use-visual-viewport";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
/**
 * 화면 하단 고정 액션 영역.
 * 화면 전환 애니메이션(transform) 안에 있으면 fixed 위치가 틀어지므로 body로 포털한다.
 * aboveNav: 여행방 하단 탭바 위에 띄운다. false면 기기 하단 안전 영역 위에 붙인다.
 */
export function ActionBar({ children, className, aboveNav = true }: {
    children: React.ReactNode;
    className?: string;
    aboveNav?: boolean;
}) {
    const translateUI = useTranslation();
    const [mounted, setMounted] = useState(false);
    const viewport=useVisualViewport();
    const keyboardInset=viewport&&viewport.inset>100?viewport.inset:0;
    useEffect(()=>setMounted(true),[]);
    if (!mounted)
        return null;
    return createPortal(<div style={keyboardInset ? { bottom: keyboardInset + 8 } : undefined} className={cn("pointer-events-none fixed inset-x-0 lg:left-[var(--side-w)] z-30 mx-auto flex max-w-lg gap-2 px-4 print:hidden [&>*]:pointer-events-auto", aboveNav ? "bottom-nav-offset" : "bottom-0 pb-[max(1rem,env(safe-area-inset-bottom))]", className)}>
      {translateUI(children)}
    </div>, document.body);
}
