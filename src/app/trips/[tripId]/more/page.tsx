"use client";

import Link from "next/link";
import { BarChart3, ChevronRight, CircleDollarSign, ListChecks, Plane, Settings, Vote } from "lucide-react";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { useTrip } from "@/components/trip/trip-provider";
import { formatRange } from "@/lib/date";

const MENU = [
  { href: "flights", label: "항공편", desc: "등록 · D-day 카운트다운", icon: Plane },
  { href: "checklist", label: "체크리스트", desc: "공용 · 개인 준비물", icon: ListChecks },
  { href: "polls", label: "투표", desc: "장소 후보 투표", icon: Vote },
  { href: "exchange", label: "환율 계산기", desc: "현지 통화 ↔ 원화", icon: CircleDollarSign },
  { href: "report", label: "여행 리포트", desc: "요약 카드 · SNS 공유", icon: BarChart3 },
  { href: "settings", label: "설정", desc: "여행방 관리 · 위치 공유 · 오프라인", icon: Settings },
];

export default function MorePage() {
  const { trip } = useTrip();
  return (
    <TabPage>
      <PageHeader title="더보기" back="/trips" />
      <div className="mb-4 rounded-2xl bg-primary p-5 text-white">
        <p className="text-sm text-light">{trip.destination ?? "여행지 미정"}</p>
        <p className="mt-1 text-xl font-bold">{trip.name}</p>
        <p className="mt-1 text-sm text-white/80">{formatRange(trip.start_date, trip.end_date)}</p>
      </div>
      <ul className="overflow-hidden rounded-2xl bg-white ring-1 ring-border/60">
        {MENU.map(({ href, label, desc, icon: Icon }) => (
          <li key={href} className="border-b border-border/60 last:border-0">
            <Link href={`/trips/${trip.id}/more/${href}`} className="flex min-h-[64px] items-center gap-3 px-4 active:bg-surface">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-secondary">
                <Icon className="h-5 w-5" />
              </span>
              <span className="flex-1">
                <span className="block font-semibold">{label}</span>
                <span className="block text-xs text-ink-muted">{desc}</span>
              </span>
              <ChevronRight className="h-5 w-5 text-light" />
            </Link>
          </li>
        ))}
      </ul>
    </TabPage>
  );
}
