"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useState } from "react";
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
    const [keyboardInset, setKeyboardInset] = useState(0);
    useEffect(() => setMounted(true), []);
    useEffect(() => {
        const viewport = window.visualViewport;
        if (!viewport)
            return;
        const update = () => {
            const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
            setKeyboardInset(inset > 100 ? inset : 0);
        };
        update();
        viewport.addEventListener("resize", update);
        viewport.addEventListener("scroll", update);
        return () => {
            viewport.removeEventListener("resize", update);
            viewport.removeEventListener("scroll", update);
        };
    }, []);
    if (!mounted)
        return null;
    return createPortal(<div style={keyboardInset ? { bottom: keyboardInset + 8 } : undefined} className={cn("pointer-events-none fixed inset-x-0 z-30 mx-auto flex max-w-lg gap-2 px-4 print:hidden [&>*]:pointer-events-auto", aboveNav ? "bottom-nav-offset" : "bottom-0 pb-[max(1rem,env(safe-area-inset-bottom))]", className)}>
      {translateUI(children)}
    </div>, document.body);
}
