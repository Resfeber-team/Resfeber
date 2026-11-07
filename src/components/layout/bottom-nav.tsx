"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { NavIcons } from "@/components/icons";
import { cn } from "@/lib/utils";

export const TABS = [
  { href: "map", label: "지도", icon: NavIcons.map },
  { href: "schedule", label: "일정", icon: NavIcons.schedule },
  { href: "album", label: "앨범", icon: NavIcons.album },
  { href: "expenses", label: "정산", icon: NavIcons.expenses },
  { href: "more", label: "더보기", icon: NavIcons.more },
] as const;

/** 탭바를 숨기는 전체 화면 경로 */
const HIDDEN = ["/story"];

export function tabIndexOf(pathname: string) {
  return TABS.findIndex((t) => pathname.split("/")[3] === t.href);
}

export function BottomNav({ tripId }: { tripId: string }) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    TABS.forEach((t) => router.prefetch(`/trips/${tripId}/${t.href}`));
  }, [router, tripId]);

  if (HIDDEN.some((h) => pathname.includes(h))) return null;

  return (
    <nav
      aria-label="여행방 메뉴"
      className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4"
      style={{ bottom: "max(var(--nav-gap), env(safe-area-inset-bottom))" }}
    >
      <ul className="glass pointer-events-auto flex h-[var(--nav-h)] w-full max-w-[420px] items-center justify-between rounded-[26px] px-1.5 shadow-float ring-1 ring-black/[0.06]">
        {TABS.map(({ href, label, icon: Icon }) => {
          const full = `/trips/${tripId}/${href}`;
          const active = pathname === full || pathname.startsWith(`${full}/`);
          return (
            <li key={href} className="relative flex-1">
              <Link
                href={full}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-[52px] flex-col items-center justify-center gap-0.5 rounded-[20px] text-[11px] font-semibold tracking-tight transition-colors duration-200 active:scale-95",
                  active ? "text-primary" : "text-ink-subtle"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-[20px] bg-primary/[0.09]"
                    transition={{ type: "spring", stiffness: 520, damping: 38 }}
                  />
                )}
                <motion.span
                  className="relative"
                  animate={{ scale: active ? 1.08 : 1, y: active ? -1 : 0 }}
                  transition={{ type: "spring", stiffness: 600, damping: 30 }}
                >
                  <Icon size={24} weight={active ? "fill" : "regular"} />
                </motion.span>
                <span className="relative">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
