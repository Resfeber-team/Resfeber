"use client";
import { useEffect, useState } from "react";
import { useTranslation } from "@/components/i18n/language-provider";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ChevronLeft, NavIcons, SidebarSimple } from "@/components/icons";
import { cn } from "@/lib/utils";
import { useTrip } from "@/components/trip/trip-provider";
export const TABS = [
    { href: "map", label: "지도", icon: NavIcons.map },
    { href: "schedule", label: "일정", icon: NavIcons.schedule },
    { href: "album", label: "앨범", icon: NavIcons.album },
    { href: "expenses", label: "정산", icon: NavIcons.expenses },
    { href: "more", label: "더보기", icon: NavIcons.more },
] as const;
/** 탭바를 숨기는 전체 화면 경로 */
const HIDDEN = ["/story", "/assistant"];
export function tabIndexOf(pathname: string) {
    return TABS.findIndex((t) => pathname.split("/")[3] === t.href);
}
export function BottomNav({ tripId }: {
    tripId: string;
}) {
    const translateUI = useTranslation();
    const pathname = usePathname();
    const router = useRouter();
    if (HIDDEN.some((h) => pathname.includes(h)))
        return null;
    return (<>
    <SideNav tripId={tripId}/>
    <nav aria-label={translateUI("여행방 메뉴")} className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4 lg:hidden" style={{ bottom: "max(var(--nav-gap), env(safe-area-inset-bottom))" }}>
      <ul className="glass pointer-events-auto flex h-[var(--nav-h)] w-full max-w-[420px] items-center justify-between rounded-[26px] px-1.5 shadow-float ring-1 ring-black/[0.06]">
        {translateUI(TABS.map(({ href, label, icon: Icon }) => {
            const full = `/trips/${tripId}/${href}`;
            const active = pathname === full || pathname.startsWith(`${full}/`);
            return (<li key={href} className="relative flex-1">
              <Link href={full} prefetch={false} onPointerEnter={()=>router.prefetch(full)} onFocus={()=>router.prefetch(full)} aria-current={active ? "page" : undefined} className={cn("relative flex h-[52px] flex-col items-center justify-center gap-0.5 rounded-[20px] text-[11px] font-semibold tracking-tight transition-colors duration-200 active:scale-95", active ? "text-primary" : "text-ink-muted")}>
                {translateUI(active && (<motion.span layoutId="nav-pill" className="absolute inset-0 rounded-[20px] bg-primary/[0.09]" transition={{ type: "spring", stiffness: 520, damping: 38 }}/>))}
                <motion.span className="relative" animate={{ scale: active ? 1.08 : 1, y: active ? -1 : 0 }} transition={{ type: "spring", stiffness: 600, damping: 30 }}>
                  <Icon size={24} weight={active ? "fill" : "regular"}/>
                </motion.span>
                <span className="relative">{translateUI(label)}</span>
              </Link>
            </li>);
        }))}
      </ul>
    </nav>
    </>);
}
/** 넓은 화면(lg 이상)에서 하단 탭바 대신 쓰는 좌측 사이드바 */
const SIDE_KEY = "rf:side-collapsed";
/** 사이드바 접힘 상태 (기기별 저장). html[data-side] 로 --side-w 를 바꾸고 CSS가 폭 변화를 애니메이션한다. */
function useSideCollapsed() {
    const [collapsed, setCollapsed] = useState(false);
    useEffect(() => {
        try { setCollapsed(localStorage.getItem(SIDE_KEY) === "1"); } catch { /* 저장소를 못 쓰면 펼친 상태 */ }
    }, []);
    useEffect(() => {
        const root = document.documentElement;
        if (collapsed) root.dataset.side = "collapsed"; else delete root.dataset.side;
        try { localStorage.setItem(SIDE_KEY, collapsed ? "1" : "0"); } catch { /* 무시 */ }
    }, [collapsed]);
    useEffect(() => () => { delete document.documentElement.dataset.side; }, []);
    return [collapsed, setCollapsed] as const;
}
/** 넓은 화면(lg 이상)에서 하단 탭바 대신 쓰는 좌측 사이드바. 접으면 아이콘만 남는다. */
function SideNav({ tripId }: {
    tripId: string;
}) {
    const translateUI = useTranslation();
    const pathname = usePathname();
    const router = useRouter();
    const { trip } = useTrip();
    const [collapsed, setCollapsed] = useSideCollapsed();
    const label = cn("whitespace-nowrap transition-[opacity,transform] duration-200", collapsed ? "pointer-events-none -translate-x-1 opacity-0" : "opacity-100");
    return (<nav aria-label={translateUI("여행방 메뉴")} className="fixed inset-y-0 left-0 z-30 hidden w-[var(--side-w)] flex-col overflow-hidden border-r border-border/70 bg-white/80 px-3 pb-4 pt-5 backdrop-blur-xl lg:flex">
      <Link href="/trips" title={translateUI("모든 여행")} className="group mb-5 flex items-center gap-2 rounded-2xl px-2.5 py-2 transition-colors hover:bg-fill">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform group-hover:-translate-x-0.5"><ChevronLeft className="h-[18px] w-[18px]"/></span>
        <span className={cn("min-w-0", label)}>
          <span className="block text-[11px] font-bold text-ink-subtle">{translateUI("모든 여행")}</span>
          <span className="block truncate text-[16px] font-extrabold leading-tight tracking-tight">{trip.name}</span>
        </span>
      </Link>
      <ul className="flex flex-col gap-1">
        {translateUI(TABS.map(({ href, label: text, icon: Icon }) => {
            const full = `/trips/${tripId}/${href}`;
            const active = pathname === full || pathname.startsWith(`${full}/`);
            return (<li key={href} className="relative">
              <Link href={full} prefetch={false} title={collapsed ? translateUI(text) : undefined} onPointerEnter={()=>router.prefetch(full)} onFocus={()=>router.prefetch(full)} aria-current={active ? "page" : undefined} className={cn("relative flex h-12 items-center gap-3 rounded-2xl px-[15px] text-[15px] font-semibold transition-colors duration-150", active ? "text-primary" : "text-ink-muted hover:bg-fill hover:text-ink")}>
                {translateUI(active && (<motion.span layoutId="side-pill" className="absolute inset-0 rounded-2xl bg-primary/[0.09]" transition={{ type: "spring", stiffness: 520, damping: 38 }}/>))}
                <Icon size={22} weight={active ? "fill" : "regular"} className="relative shrink-0"/>
                <span className={cn("relative", label)}>{translateUI(text)}</span>
              </Link>
            </li>);
        }))}
      </ul>
      <button type="button" onClick={() => setCollapsed((v) => !v)} aria-expanded={!collapsed} aria-label={translateUI(collapsed ? "사이드바 펼치기" : "사이드바 접기")} title={translateUI(collapsed ? "사이드바 펼치기" : "사이드바 접기")} className="mt-auto flex h-11 items-center gap-3 rounded-2xl px-[15px] text-sm font-semibold text-ink-muted transition-colors hover:bg-fill hover:text-ink">
        <SidebarSimple size={22} className={cn("shrink-0 transition-transform duration-300", collapsed && "rotate-180")}/>
        <span className={label}>{translateUI("사이드바 접기")}</span>
      </button>
    </nav>);
}
/** 사이드바가 보이는 화면에서만 본문을 사이드바 폭만큼 민다 */
export function NavShell({ children }: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const hidden = HIDDEN.some((h) => pathname.includes(h));
    return <div className={hidden ? undefined : "lg:pl-[var(--side-w)]"}>{children}</div>;
}
