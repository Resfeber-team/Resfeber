"use client";
import { useEffect, useState } from "react";
import { useTranslation } from "@/components/i18n/language-provider";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { NavIcons, SidebarSimple, Suitcase } from "@/components/icons";
import { UserAvatar } from "@/components/user-avatar";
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
/** 넓은 화면(lg 이상)에서 하단 탭바 대신 쓰는 플로팅 글래스 사이드바. 접으면 아이콘만 남고 툴팁으로 이름을 보여 준다. */
function SideNav({ tripId }: {
    tripId: string;
}) {
    const translateUI = useTranslation();
    const pathname = usePathname();
    const router = useRouter();
    const { trip, me } = useTrip();
    const [collapsed, setCollapsed] = useSideCollapsed();
    // 지도 화면에서는 사이드바가 지도 위에 떠 있으므로 아래 Google 로고가 가려지지 않게 띄운다
    const onMap = pathname === `/trips/${tripId}/map`;
    const fade = cn("whitespace-nowrap transition-opacity duration-200", collapsed ? "pointer-events-none opacity-0" : "opacity-100 delay-75");
    const tip = cn("pointer-events-none absolute left-full top-1/2 z-40 ml-4 -translate-y-1/2 whitespace-nowrap rounded-xl bg-white/85 px-3 py-1.5 text-[13px] font-semibold text-ink opacity-0 shadow-float ring-1 ring-black/5 backdrop-blur-xl transition-opacity duration-150", collapsed && "group-hover:opacity-100 group-focus-within:opacity-100");
    return (<nav aria-label={translateUI("여행방 메뉴")} className={cn("fixed left-3 top-3 z-30 hidden w-[calc(var(--side-w)-24px)] flex-col transition-[bottom] duration-300", onMap ? "bottom-9" : "bottom-3", " rounded-[28px] bg-white/45 px-3 pb-3 pt-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_2px_rgba(15,23,42,0.06),0_10px_30px_-18px_rgba(15,23,42,0.25)] ring-1 ring-black/[0.06] backdrop-blur-2xl backdrop-saturate-150 lg:flex")}>
      {/* 헤더: 펼침이면 오른쪽에, 접힘이면 배지 아래에 접기 버튼 */}
      <div className={cn("flex px-1.5 py-1", collapsed ? "flex-col items-center gap-2 px-0" : "items-center gap-3")}>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#3B82F6] text-[17px] font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]">{trip.name.trim().charAt(0)}</span>
        {!collapsed && (<span className="min-w-0 flex-1 animate-fade-in">
            <span className="block truncate text-[10.5px] font-bold uppercase tracking-[0.12em] text-ink-subtle">{trip.destination ?? translateUI("여행지 미정")}</span>
            <span className="block truncate text-[15px] font-extrabold tracking-tight">{trip.name}</span>
          </span>)}
        <span className="group relative">
          <button type="button" onClick={() => setCollapsed((v) => !v)} aria-expanded={!collapsed} aria-label={translateUI(collapsed ? "사이드바 펼치기" : "사이드바 접기")} className="flex h-9 w-9 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-white/70 hover:text-ink">
            <SidebarSimple size={20}/>
          </button>
          <span role="tooltip" className={tip}>{translateUI("사이드바 펼치기")}</span>
        </span>
      </div>

      <p className={cn("mb-1.5 mt-5 px-3 text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink-subtle", fade)}>{translateUI("메뉴")}</p>
      <ul className="flex flex-col gap-1">
        {translateUI(TABS.map(({ href, label: text, icon: Icon }) => {
            const full = `/trips/${tripId}/${href}`;
            const active = pathname === full || pathname.startsWith(`${full}/`);
            return (<li key={href} className="group relative">
              <Link href={full} prefetch={false} onPointerEnter={()=>router.prefetch(full)} onFocus={()=>router.prefetch(full)} aria-current={active ? "page" : undefined} aria-label={collapsed ? translateUI(text) : undefined} className={cn("relative flex h-11 items-center gap-3 rounded-2xl px-[15px] text-[14.5px] font-semibold transition-colors duration-150", active ? "text-ink" : "text-ink-muted hover:bg-white/30 hover:text-ink")}>
                {translateUI(active && (<motion.span layoutId="side-pill" className="absolute inset-0 rounded-2xl bg-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_0_0_0_1px_rgba(255,255,255,0.55)] ring-1 ring-black/[0.05] backdrop-blur-md" transition={{ type: "spring", stiffness: 520, damping: 38 }}/>))}
                <Icon size={21} weight={active ? "fill" : "regular"} className={cn("relative shrink-0", active && "text-primary")}/>
                <span className={cn("relative", fade)}>{translateUI(text)}</span>
              </Link>
              <span role="tooltip" className={tip}>{translateUI(text)}</span>
            </li>);
        }))}
      </ul>

      <div className="mt-auto">
        <div className={cn("overflow-hidden rounded-[22px] transition-[background-color,box-shadow,padding] duration-300", collapsed ? "p-0" : "bg-white/35 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] ring-1 ring-black/[0.05]")}>
          {/* 접힌 상태에선 이름을 빼서 아바타가 메뉴 아이콘과 같은 세로축에 오게 한다 */}
          <div className={cn("flex items-center", collapsed ? "justify-center" : "gap-2.5")}>
            <UserAvatar id={me.id} name={me.display_name} src={me.avatar_url} size={collapsed ? 40 : 34}/>
            {!collapsed && (<span className="min-w-0 animate-fade-in">
                <span className="block truncate text-[13px] font-bold">{me.display_name}</span>
                <span className="block truncate text-[11px] text-ink-subtle">{translateUI("함께하는 여행")}</span>
              </span>)}
          </div>
          <div className={cn("group relative", collapsed ? "mt-2" : "mt-3")}>
            <Link href="/trips" aria-label={translateUI("모든 여행")} className={cn("flex h-10 items-center justify-center gap-1.5 rounded-2xl text-[13px] font-bold transition-[filter,background-color]", collapsed ? "mx-auto w-10 bg-white/70 text-ink-muted ring-1 ring-black/5 hover:bg-white hover:text-ink" : "w-full bg-brand text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-110")}>
              <Suitcase className="h-4 w-4 shrink-0"/>
              {!collapsed && <span className="whitespace-nowrap">{translateUI("모든 여행")}</span>}
            </Link>
            <span role="tooltip" className={tip}>{translateUI("모든 여행")}</span>
          </div>
        </div>
      </div>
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
