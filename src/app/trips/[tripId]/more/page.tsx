"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useAssistantAvailable } from "@/hooks/use-assistant";
import Link from "next/link";
import { TravelTipCard } from "@/components/tips/travel-tip-card";
import { BarChart3, ChevronRight, Lightbulb, TrainFront, CircleDollarSign, ListChecks, Plane, Settings, Vote } from "@/components/icons";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { useTrip } from "@/components/trip/trip-provider";
import { formatRange } from "@/lib/date";
const MENU = [
    {
        href: "phrases",
        label: "여행 회화",
        desc: "현지어 · 읽는 법 · 발음",
        icon: ListChecks,
        color: "#4F46E5",
    },
    {
        href: "transit",
        label: "실시간 대중교통",
        desc: "근처 역 운행 상태 · 다음 열차 · 버스",
        icon: TrainFront,
        color: "#0284C7",
    },
    {
        href: "flights",
        label: "항공편 · 탑승권",
        desc: "탑승권 스캔 · 게이트 · 운항 상태",
        icon: Plane,
        color: "#4F46E5",
    },
    {
        href: "checklist",
        label: "체크리스트",
        desc: "공용 · 개인 준비물",
        icon: ListChecks,
        color: "#12B76A",
    },
    {
        href: "polls",
        label: "투표",
        desc: "장소 후보 투표",
        icon: Vote,
        color: "#F79009",
    },
    {
        href: "exchange",
        label: "환율 계산기",
        desc: "현지 통화 ↔ 원화",
        icon: CircleDollarSign,
        color: "#0284C7",
    },
    {
        href: "report",
        label: "여행 리포트",
        desc: "요약 카드 · SNS 공유",
        icon: BarChart3,
        color: "#F43F5E",
    },
    {
        href: "tips",
        label: "여행 꿀팁",
        desc: "처음 가는 여행자를 위한 준비 · 현지 팁",
        icon: Lightbulb,
        color: "#D97706",
    },
    {
        href: "settings",
        label: "설정",
        desc: "여행방 관리 · 위치 공유 · 오프라인",
        icon: Settings,
        color: "#64748B",
    },
];
export default function MorePage() {
    const translateUI = useTranslation();
    const { trip } = useTrip();
    const available = useAssistantAvailable();
    return (<TabPage wide>
      <PageHeader title={translateUI("더보기")} back="/trips" large/>
      <div className="relative mb-5 overflow-hidden rounded-3xl bg-brand p-5 lg:p-7 text-white shadow-[0_16px_40px_-16px_rgba(59,130,246,0.7)]">
        <svg className="absolute inset-0 h-full w-full opacity-25" viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden="true">
          <path d="M-10 100 C 60 40, 110 120, 170 70 S 260 20, 320 50" fill="none" stroke="white" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round"/>
        </svg>
        <p className="relative text-sm font-medium text-white/75">{trip.destination ?? translateUI("여행지 미정")}</p>
        <p className="relative mt-1 text-[22px] font-extrabold tracking-tight">{trip.name}</p>
        <p className="relative mt-1 text-sm text-white/80">{translateUI(formatRange(trip.start_date, trip.end_date))}</p>
      </div>
      <TravelTipCard className="mb-4"/>
      <ul className="overflow-hidden rounded-3xl bg-white shadow-card lg:grid lg:grid-cols-3 lg:gap-3 lg:overflow-visible lg:rounded-none lg:bg-transparent lg:shadow-none">
        {translateUI(MENU.filter((item) => item.href !== "phrases" || available).map(({ href, label, desc, icon: Icon, color }) => (<li key={href} className="border-b border-border/70 last:border-0 lg:border-0">
            <Link href={`/trips/${trip.id}/more/${href}`} className="flex min-h-[68px] items-center gap-3.5 px-4 transition-colors hover:bg-fill/60 active:bg-fill lg:h-full lg:min-h-[132px] lg:flex-col lg:items-start lg:gap-3 lg:rounded-2xl lg:bg-white lg:p-5 lg:shadow-card lg:ring-1 lg:ring-border/60 lg:transition-[transform,box-shadow] lg:duration-150 lg:hover:-translate-y-0.5 lg:hover:bg-white lg:hover:shadow-float">
              <span className="flex h-10 w-10 items-center justify-center rounded-[14px] text-white" style={{ backgroundColor: color }}>
                <Icon weight="fill" className="h-5 w-5"/>
              </span>
              <span className="flex-1">
                <span className="block font-semibold">{translateUI(label)}</span>
                <span className="block text-xs text-ink-muted">{translateUI(desc)}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-ink-subtle lg:hidden"/>
            </Link>
          </li>)))}
      </ul>
    </TabPage>);
}
