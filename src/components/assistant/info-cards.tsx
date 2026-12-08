"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useTranslation } from "@/components/i18n/language-provider";
import { useTrip } from "@/components/trip/trip-provider";
import { AssistantPlaceCard } from "@/components/assistant/place-card";
import { useSpeak } from "@/hooks/use-speak";
import { BarChart3, CalendarDays, Loader2, ChevronRight, CircleDollarSign, Info, Lightbulb, ListChecks, Plane, Play, TrainFront, Umbrella, Vote, Wallet, Warning, type AppIcon } from "@/components/icons";
import type { InfoCard, ShortcutTarget } from "@/lib/assistant-types";
import { formatMoney } from "@/lib/constants";
import { formatDate } from "@/lib/date";
import { SCHEDULE_META } from "@/lib/schedule";
import { EXPENSE_CATEGORY_META } from "@/lib/settlement";
import { conditionFor } from "@/lib/weather";

const FADE = { duration: 0.2, ease: [0.32, 0.72, 0, 1] } as const;
const SHELL = "overflow-hidden rounded-2xl border border-border/80 bg-white text-ink shadow-card";

function CardTitle({ icon: Icon, color, children, right }: { icon: AppIcon; color: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (<div className="flex items-center gap-2 px-4 pt-3.5">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}1a`, color }}><Icon weight="fill" className="h-4 w-4"/></span>
      <p className="min-w-0 flex-1 truncate text-[13px] font-bold text-ink-muted">{children}</p>
      {right}
    </div>);
}

function WeatherCard({ card }: { card: Extract<InfoCard, { kind: "weather" }> }) {
  const translateUI = useTranslation();
  return (<div className={SHELL}>
      <CardTitle icon={Umbrella} color="#0284C7">{translateUI("날씨 예보")}</CardTitle>
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-4 pt-3">
        {card.days.map((d) => {
          const c = conditionFor(d.id);
          return (<div key={d.date} className="min-w-[96px] flex-1 rounded-xl p-3 text-white" style={{ background: `linear-gradient(160deg, ${c.gradient[0]}, ${c.gradient[2]})` }}>
              <p className="text-[11px] font-semibold opacity-80">{d.dayIndex >= 0 ? `Day ${d.dayIndex + 1} · ` : ""}{translateUI(formatDate(d.date, "M/d"))}</p>
              <c.Icon weight="fill" className="mt-2 h-7 w-7" style={{ color: c.accent }}/>
              <p className="mt-1 truncate text-xs font-medium opacity-90">{translateUI(d.description)}</p>
              <p className="mt-0.5 text-[15px] font-bold tabular-nums">{Math.round(d.max)}° <span className="font-medium opacity-70">/ {Math.round(d.min)}°</span></p>
              {d.pop > 0 && <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold opacity-90"><Umbrella className="h-3 w-3"/>{d.pop}%</p>}
            </div>);
        })}
      </div>
    </div>);
}

function DayPlanCard({ card }: { card: Extract<InfoCard, { kind: "day_plan" }> }) {
  const translateUI = useTranslation();
  const { trip } = useTrip();
  return (<div className={SHELL}>
      <CardTitle icon={CalendarDays} color="#6366F1" right={<Link href={`/trips/${trip.id}/schedule`} className="flex items-center text-xs font-semibold text-primary">{translateUI("일정 보기")}<ChevronRight className="h-3 w-3"/></Link>}>
        Day {card.dayIndex + 1} · {translateUI(formatDate(card.date, "M월 d일 (EEE)"))}
      </CardTitle>
      {card.items.length === 0 ? <p className="px-4 pb-4 pt-2 text-sm text-ink-muted">{translateUI("아직 일정이 없어요.")}</p> : (<ol className="relative px-4 pb-3.5 pt-2.5 before:absolute before:bottom-6 before:left-[70px] before:top-5 before:w-px before:bg-border">
          {card.items.map((it, i) => {
            const meta = SCHEDULE_META[it.type];
            return (<li key={i} className="relative flex items-center gap-3 py-1.5">
                <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-ink-muted">{it.time ?? "--:--"}</span>
                <span className="relative z-10 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-white" style={{ backgroundColor: meta?.color ?? "#64748B" }}/>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{translateUI(it.title || meta?.label || "")}</span>
              </li>);
          })}
        </ol>)}
    </div>);
}

function BudgetCard({ card }: { card: Extract<InfoCard, { kind: "budget" }> }) {
  const translateUI = useTranslation();
  const max = Math.max(1, ...card.byCategory.map((c) => c.krw));
  const budgetKrw = card.budget?.currency === "KRW" ? card.budget.amount : null;
  const ratio = budgetKrw && card.totalKrw != null ? Math.min(1, card.totalKrw / budgetKrw) : null;
  return (<div className={SHELL}>
      <CardTitle icon={Wallet} color="#10B981">{translateUI(`경비 ${card.count}건`)}</CardTitle>
      <div className="px-4 pb-4 pt-2">
        {card.count === 0 ? <p className="text-sm text-ink-muted">{translateUI("아직 기록한 경비가 없어요.")}</p> : (<>
            {card.totalKrw != null && <p className="text-[22px] font-extrabold tabular-nums tracking-tight">{translateUI(formatMoney(card.totalKrw, "KRW"))}</p>}
            <div className="mt-1 flex flex-wrap gap-1.5">{card.byCurrency.map((c) => <span key={c.currency} className="rounded-full bg-fill px-2 py-0.5 text-[11px] font-semibold text-ink-muted">{translateUI(formatMoney(c.amount, c.currency))}</span>)}</div>
            {ratio != null && (<div className="mt-3">
                <div className="flex justify-between text-[11px] font-semibold text-ink-muted"><span>{translateUI("공동 예산")}</span><span>{Math.round(ratio * 100)}%</span></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-fill"><motion.div initial={{ width: 0 }} animate={{ width: `${ratio * 100}%` }} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }} className={`h-full rounded-full ${ratio > 0.9 ? "bg-danger" : "bg-success"}`}/></div>
              </div>)}
            {card.byCategory.length > 0 && <ul className="mt-3 space-y-2">
              {card.byCategory.map((c) => {
                const meta = EXPENSE_CATEGORY_META[c.category as keyof typeof EXPENSE_CATEGORY_META] ?? EXPENSE_CATEGORY_META.other;
                return (<li key={c.category} className="grid grid-cols-[56px_1fr_auto] items-center gap-2 text-xs">
                    <span className="font-semibold text-ink-muted">{translateUI(meta.label)}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-fill"><motion.span initial={{ width: 0 }} animate={{ width: `${(c.krw / max) * 100}%` }} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }} className="block h-full rounded-full" style={{ backgroundColor: meta.color }}/></span>
                    <span className="font-semibold tabular-nums">{translateUI(formatMoney(c.krw, "KRW"))}</span>
                  </li>);
              })}
            </ul>}
          </>)}
      </div>
    </div>);
}

function PhrasesCard({ card }: { card: Extract<InfoCard, { kind: "phrases" }> }) {
  const translateUI = useTranslation();
  const voice = useSpeak();
  const speak = async (text: string) => {
    if (!(await voice.speak(text, card.lang))) toast.error(translateUI("이 기기에서는 음성 재생을 지원하지 않아요."));
  };
  return (<div className={SHELL}>
      <CardTitle icon={ListChecks} color="#4F46E5">{card.language || translateUI("현지 표현")}</CardTitle>
      <ul className="divide-y divide-border/70 px-4 pb-1.5 pt-1">
        {card.items.map((p, i) => (<li key={i} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-ink-muted">{p.meaning}</p>
              <p className="mt-0.5 break-words text-[17px] font-bold" lang={card.lang || undefined}>{p.local}</p>
              {p.pronunciation && <p className="text-xs font-medium text-primary">{p.pronunciation}</p>}
            </div>
            <button type="button" aria-label={translateUI("발음 듣기")} aria-busy={voice.loading === `${card.lang}:${p.local}`} onClick={() => speak(p.local)} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${voice.playing === `${card.lang}:${p.local}` ? "bg-primary text-white" : "bg-primary/10 text-primary"}`}>{voice.loading === `${card.lang}:${p.local}` ? <Loader2 className="h-4 w-4 animate-spin"/> : <Play className="h-4 w-4"/>}</button>
          </li>))}
      </ul>
    </div>);
}

const TONE = {
  info: { icon: Info, color: "#0284C7", bg: "bg-sky-50", ring: "ring-sky-200/70" },
  warning: { icon: Warning, color: "#DC2626", bg: "bg-red-50", ring: "ring-red-200/70" },
  tip: { icon: Lightbulb, color: "#D97706", bg: "bg-amber-50", ring: "ring-amber-200/70" },
} as const;

function NoticeCard({ card }: { card: Extract<InfoCard, { kind: "notice" }> }) {
  const t = TONE[card.tone];
  return (<div className={`rounded-2xl p-4 ring-1 ${t.bg} ${t.ring}`}>
      <p className="flex items-center gap-1.5 text-sm font-bold" style={{ color: t.color }}><t.icon weight="fill" className="h-4 w-4"/>{card.title}</p>
      <ul className="mt-2 space-y-1.5">
        {card.items.map((it, i) => <li key={i} className="flex gap-2 text-[13.5px] leading-relaxed text-ink"><span className="mt-[9px] h-1 w-1 shrink-0 rounded-full" style={{ backgroundColor: t.color }}/>{it}</li>)}
      </ul>
    </div>);
}

function StepsCard({ card }: { card: Extract<InfoCard, { kind: "steps" }> }) {
  return (<div className={SHELL}>
      <CardTitle icon={TrainFront} color="#0EA5E9">{card.title}</CardTitle>
      <ol className="px-4 pb-4 pt-3">
        {card.items.map((s, i) => (<li key={i} className="relative flex gap-3 pb-3 last:pb-0">
            {i < card.items.length - 1 && <span aria-hidden className="absolute bottom-0 left-[11px] top-6 w-px bg-border"/>}
            <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-500 text-[11px] font-bold text-white">{i + 1}</span>
            <div className="min-w-0 pt-0.5">
              <p className="text-sm font-semibold leading-snug">{s.title}</p>
              {s.detail && <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">{s.detail}</p>}
            </div>
          </li>))}
      </ol>
    </div>);
}

const SHORTCUTS: Record<ShortcutTarget, { label: string; icon: AppIcon; color: string; path: string }> = {
  exchange: { label: "환율 계산기", icon: CircleDollarSign, color: "#0284C7", path: "more/exchange" },
  transit: { label: "실시간 대중교통", icon: TrainFront, color: "#0284C7", path: "more/transit" },
  checklist: { label: "체크리스트", icon: ListChecks, color: "#12B76A", path: "more/checklist" },
  flights: { label: "항공편 · 탑승권", icon: Plane, color: "#4F46E5", path: "more/flights" },
  phrases: { label: "여행 회화", icon: ListChecks, color: "#4F46E5", path: "more/phrases" },
  tips: { label: "여행 꿀팁", icon: Lightbulb, color: "#D97706", path: "more/tips" },
  report: { label: "여행 리포트", icon: BarChart3, color: "#F43F5E", path: "more/report" },
  expenses: { label: "정산", icon: Wallet, color: "#10B981", path: "expenses" },
  schedule: { label: "일정", icon: CalendarDays, color: "#6366F1", path: "schedule" },
  polls: { label: "투표", icon: Vote, color: "#F79009", path: "more/polls" },
};

function ShortcutCard({ card }: { card: Extract<InfoCard, { kind: "shortcut" }> }) {
  const translateUI = useTranslation();
  const { trip } = useTrip();
  const s = SHORTCUTS[card.target];
  return (<Link href={`/trips/${trip.id}/${s.path}`} className={`${SHELL} press flex items-center gap-3 p-3 transition-colors hover:bg-fill/50`}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ backgroundColor: s.color }}><s.icon weight="fill" className="h-5 w-5"/></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{translateUI(s.label)}</span>
        {card.note && <span className="block truncate text-xs text-ink-muted">{card.note}</span>}
      </span>
      <ChevronRight className="h-4 w-4 text-ink-subtle"/>
    </Link>);
}

function PlacesCard({ card }: { card: Extract<InfoCard, { kind: "places" }> }) {
  if (card.places.length === 1) return <AssistantPlaceCard place={card.places[0]}/>;
  // 스냅 위치가 패딩을 무시하고 끝에 붙지 않도록 scroll-padding과 끝 여백을 함께 준다
  return (<div className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 pt-0.5">
      {card.places.map((p) => <div key={p.placeId ?? p.name} className="w-[78%] max-w-[300px] shrink-0 snap-start"><AssistantPlaceCard place={p}/></div>)}
      <div aria-hidden className="w-2 shrink-0"/>
    </div>);
}

/** 비서 답변에 붙는 카드 하나 (짧은 페이드로 등장) */
export function AssistantCard({ card }: { card: InfoCard }) {
  const body = card.kind === "places" ? <PlacesCard card={card}/>
    : card.kind === "weather" ? <WeatherCard card={card}/>
    : card.kind === "day_plan" ? <DayPlanCard card={card}/>
    : card.kind === "budget" ? <BudgetCard card={card}/>
    : card.kind === "phrases" ? <PhrasesCard card={card}/>
    : card.kind === "notice" ? <NoticeCard card={card}/>
    : card.kind === "steps" ? <StepsCard card={card}/>
    : <ShortcutCard card={card}/>;
  return <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={FADE}>{body}</motion.div>;
}
