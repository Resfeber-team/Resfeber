"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { NavIcons } from "@/components/icons";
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
function SideNav({ tripId }: {
    tripId: string;
}) {
    const translateUI = useTranslation();
    const pathname = usePathname();
    const router = useRouter();
    const { trip } = useTrip();
    return (<nav aria-label={translateUI("여행방 메뉴")} className="fixed inset-y-0 left-0 z-30 hidden w-[var(--side-w)] flex-col border-r border-border/70 bg-white/80 px-3 pb-6 pt-5 backdrop-blur-xl lg:flex">
      <Link href="/trips" className="mb-6 block rounded-2xl px-3 py-2 transition-colors hover:bg-fill">
        <span className="block text-[11px] font-bold uppercase tracking-widest text-primary">Resfeber</span>
        <span className="mt-0.5 block truncate text-[17px] font-extrabold tracking-tight">{trip.name}</span>
        <span className="block truncate text-xs text-ink-muted">{trip.destination ?? translateUI("여행지 미정")}</span>
      </Link>
      <ul className="flex flex-col gap-1">
        {translateUI(TABS.map(({ href, label, icon: Icon }) => {
            const full = `/trips/${tripId}/${href}`;
            const active = pathname === full || pathname.startsWith(`${full}/`);
            return (<li key={href} className="relative">
              <Link href={full} prefetch={false} onPointerEnter={()=>router.prefetch(full)} onFocus={()=>router.prefetch(full)} aria-current={active ? "page" : undefined} className={cn("relative flex h-12 items-center gap-3 rounded-2xl px-3.5 text-[15px] font-semibold transition-colors duration-150", active ? "text-primary" : "text-ink-muted hover:bg-fill hover:text-ink")}>
                {translateUI(active && (<motion.span layoutId="side-pill" className="absolute inset-0 rounded-2xl bg-primary/[0.09]" transition={{ type: "spring", stiffness: 520, damping: 38 }}/>))}
                <Icon size={22} weight={active ? "fill" : "regular"} className="relative"/>
                <span className="relative">{translateUI(label)}</span>
              </Link>
            </li>);
        }))}
      </ul>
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
