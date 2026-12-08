"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "@/components/icons";
import { cn } from "@/lib/utils";
function useScrolled(threshold = 8) {
    const [scrolled, setScrolled] = useState(false);
    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > threshold);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, [threshold]);
    return scrolled;
}
export function PageHeader({ title, back, right, subtitle, large, }: {
    title: React.ReactNode;
    back?: string;
    right?: React.ReactNode;
    subtitle?: React.ReactNode;
    /** iOS 스타일 큰 제목 (스크롤 시 작은 제목으로 전환) */
    large?: boolean;
}) {
    const translateUI = useTranslation();
    const scrolled = useScrolled();
    const compactTitle = !large || scrolled;
    return (<>
      <header className={cn("sticky top-0 z-20 -mx-4 pt-safe transition-[background-color,box-shadow] duration-200", scrolled ? "glass shadow-[0_1px_0_rgba(15,18,34,0.06)]" : "bg-background")}>
        <div className="flex h-14 items-center gap-1 px-2">
          {translateUI(back ? (<Link href={back} aria-label={translateUI("뒤로")} className={cn("flex h-11 w-11 items-center justify-center rounded-full text-ink transition-transform active:scale-90 active:bg-fill", back === "/trips" && "lg:hidden")}>
              <ChevronLeft className="h-[22px] w-[22px]"/>
            </Link>) : (<span className="w-2"/>))}
          <h1 className={cn("min-w-0 flex-1 truncate text-[17px] font-bold tracking-tight transition-all duration-200", compactTitle ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0", back && "text-center")}>
            {translateUI(title)}
          </h1>
          <div className="flex min-w-[44px] items-center justify-end gap-1">{translateUI(right)}</div>
        </div>
      </header>
      {translateUI(large && (<div className="px-1 pb-2 pt-1">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">{translateUI(title)}</h1>
          {translateUI(subtitle && <p className="mt-1 text-sm text-ink-muted">{translateUI(subtitle)}</p>)}
        </div>))}
    </>);
}
export function TabPage({ children, withAction, wide, className }: {
    children: React.ReactNode;
    withAction?: boolean;
    /** 넓은 화면에서 다단 배치를 쓰는 탭 */
    wide?: boolean;
    className?: string;
}) {
    const translateUI = useTranslation();
    return (<main className={cn("mx-auto min-h-dvh max-w-lg px-4 md:max-w-2xl", wide ? "lg:max-w-6xl" : "lg:max-w-3xl", withAction ? "pb-[calc(var(--nav-space)+96px)]" : "pb-nav", className)}>{translateUI(children)}</main>);
}
