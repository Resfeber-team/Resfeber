"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Map, MoreHorizontal, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "map", label: "지도", icon: Map },
  { href: "schedule", label: "일정", icon: CalendarDays },
  { href: "expenses", label: "정산", icon: Wallet },
  { href: "more", label: "더보기", icon: MoreHorizontal },
];

export function BottomNav({ tripId }: { tripId: string }) {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white/95 backdrop-blur pb-safe" aria-label="여행방 메뉴">
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {TABS.map(({ href, label, icon: Icon }) => {
          const full = `/trips/${tripId}/${href}`;
          const active = pathname === full || pathname.startsWith(`${full}/`);
          return (
            <li key={href}>
              <Link
                href={full}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors",
                  active ? "text-primary" : "text-ink-muted"
                )}
              >
                <Icon className={cn("h-6 w-6", active && "stroke-[2.4]")} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
