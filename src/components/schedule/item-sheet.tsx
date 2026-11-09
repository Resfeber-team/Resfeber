"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, Clock, ExternalLink, Plus, Search, Trash2, Vote } from "@/components/icons";
import { useTranslation } from "@/components/i18n/language-provider";
import { useTrip } from "@/components/trip/trip-provider";
import { Button } from "@/components/ui/button";
import { Input, Label, Segmented } from "@/components/ui/input";
import { BottomSheet } from "@/components/ui/sheet";
import { CATEGORY_META } from "@/lib/constants";
import { hhmm } from "@/lib/datetime";
import { isMeal, SCHEDULE_META, tabelogSearchUrl } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import type { Marker, ScheduleItem, ScheduleType } from "@/types/db";

export type ItemDraft = Omit<ScheduleItem, "id" | "trip_id" | "order_index"> & { id?: string };

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  date: string;
  item: ScheduleItem | null;
  onSave: (draft: ItemDraft) => Promise<void>;
  onDelete: (item: ScheduleItem) => Promise<void>;
  onAddPlace?: (category: Marker["category"]) => void;
  onCreatePoll?: (item: ScheduleItem) => void;
  pendingMarkerId?: string | null;
  /** 새 일정의 추천 시각 (그날 마지막 일정 다음) */
  suggestedTime?: string | null;
};

const QUICK_TIMES = ["09:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"];

export function ScheduleItemSheet({ open, onOpenChange, date, item, onSave, onDelete, onAddPlace, onCreatePoll, pendingMarkerId, suggestedTime }: Props) {
  const t = useTranslation();
  const { trip, markers } = useTrip();
  const [type, setType] = useState<ScheduleType>("spot");
  const [time, setTime] = useState("");
  const [title, setTitle] = useState("");
  const [markerId, setMarkerId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [tabelogUrl, setTabelogUrl] = useState("");
  const [score, setScore] = useState("");
  const [budget, setBudget] = useState("");
  const [area, setArea] = useState("");
  const [keyword, setKeyword] = useState("");
  const [customTime, setCustomTime] = useState(false);
  const [saving, setSaving] = useState(false);
  const timeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setType(item?.type ?? "spot");
    const initialTime = hhmm(item?.time) ?? (item ? "" : suggestedTime ?? "");
    setTime(initialTime);
    setCustomTime(Boolean(initialTime) && !QUICK_TIMES.includes(initialTime));
    setTitle(item?.title ?? "");
    setMarkerId(item?.marker_id ?? null);
    setQuery("");
    setTabelogUrl(item?.tabelog_url ?? "");
    setScore(item?.tabelog_score != null ? String(item.tabelog_score) : "");
    setBudget(item?.tabelog_budget ?? "");
    setArea(trip.destination ?? "");
    setKeyword(item?.type === "breakfast" ? "モーニング" : item?.type === "lunch" ? "ラーメン" : item?.type === "dinner" ? "居酒屋" : "");
  }, [open, item, trip.destination, suggestedTime]);

  useEffect(() => {
    if (!pendingMarkerId) return;
    setMarkerId(pendingMarkerId);
    const m = markers.find((x) => x.id === pendingMarkerId);
    if (m) setTitle(m.name);
  }, [pendingMarkerId, markers]);

  const meal = isMeal(type);
  const flight = type === "flight";

  // 이 날 태그된 장소 → 나머지 순, 검색어로 거르기
  const candidates = useMemo(() => {
    const pool = meal ? markers.filter((m) => m.category === "restaurant") : type === "checkin" ? markers.filter((m) => m.category === "hotel") : markers;
    const q = query.trim().toLowerCase();
    return [...pool]
      .filter((m) => !q || m.name.toLowerCase().includes(q) || (m.address ?? "").toLowerCase().includes(q))
      .sort((a, b) => Number(b.date_tag === date) - Number(a.date_tag === date) || a.name.localeCompare(b.name));
  }, [markers, meal, type, date, query]);
  const selected = markers.find((m) => m.id === markerId) ?? null;

  const pickMarker = (m: Marker) => {
    if (markerId === m.id) {
      setMarkerId(null);
      if (title === m.name) setTitle("");
      return;
    }
    setMarkerId(m.id);
    setTitle(m.name);
  };

  const submit = async () => {
    if (!meal && !flight && !title.trim() && !markerId) {
      toast.error(t("장소를 고르거나 이름을 입력해 주세요."));
      return;
    }
    const parsedScore = score ? Number(score) : null;
    setSaving(true);
    try {
      await onSave({
        id: item?.id,
        date: item?.date ?? date,
        time: time || null,
        type,
        title: title.trim() || null,
        marker_id: markerId,
        flight_id: item?.flight_id ?? null,
        tabelog_url: tabelogUrl.trim() || null,
        tabelog_score: parsedScore != null && Number.isFinite(parsedScore) ? parsedScore : null,
        tabelog_budget: budget.trim() || null,
      });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  const heading = item ? SCHEDULE_META[item.type].label : "일정 추가";
  const showPlacePicker = !flight;

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t(heading)}
      footer={
        <Button size="lg" className="w-full" onClick={submit} disabled={saving}>
          {t(saving ? "저장 중…" : item ? "저장" : "일정에 추가")}
        </Button>
      }
    >
      <div className="flex flex-col gap-6">
        {!item && (
          <Segmented
            value={type}
            onChange={(v) => {
              setType(v);
              setMarkerId(null);
            }}
            options={(["spot", "checkin"] as ScheduleType[]).map((v) => {
              const Icon = SCHEDULE_META[v].icon;
              return {
                value: v,
                label: (
                  <>
                    <Icon weight={type === v ? "fill" : "regular"} />
                    {t(SCHEDULE_META[v].label)}
                  </>
                ),
              };
            })}
          />
        )}

        {/* 시간 */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <Label className="mb-0">{t("시간")}</Label>
            {time && (
              <button type="button" onClick={() => setTime("")} className="min-h-9 px-1 text-xs font-semibold text-ink-muted">
                {t("시간 미정으로")}
              </button>
            )}
          </div>
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
            <TimeChip active={!time} onClick={() => { setTime(""); setCustomTime(false); }}>
              {t("미정")}
            </TimeChip>
            {QUICK_TIMES.map((v) => (
              <TimeChip key={v} active={time === v && !customTime} onClick={() => { setTime(v); setCustomTime(false); }}>
                {v}
              </TimeChip>
            ))}
            <TimeChip
              active={customTime}
              onClick={() => {
                setCustomTime(true);
                setTimeout(() => timeInput.current?.focus(), 50);
              }}
            >
              <Clock className="h-4 w-4" />
              {customTime && time ? time : t("직접")}
            </TimeChip>
          </div>
          {customTime && (
            <Input
              ref={timeInput}
              type="time"
              aria-label={t("시간 직접 선택")}
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mt-2 tabular"
            />
          )}
        </section>

        {/* 장소 */}
        {showPlacePicker && (
          <section>
            <div className="mb-2 flex items-center justify-between">
              <Label className="mb-0">{t(meal ? "식당" : type === "checkin" ? "숙소" : "장소")}</Label>
              {onAddPlace && (
                <button
                  type="button"
                  onClick={() => onAddPlace(meal ? "restaurant" : type === "checkin" ? "hotel" : "spot")}
                  className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-primary"
                >
                  <Plus className="h-4 w-4" />
                  {t("새 장소 찾기")}
                </button>
              )}
            </div>

            {selected && (
              <div className="mb-2 flex items-center gap-3 rounded-2xl bg-primary/[0.06] p-3 ring-1 ring-primary/20">
                <PlaceIcon m={selected} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-bold">{selected.name}</p>
                  {selected.address && <p className="truncate text-xs text-ink-muted">{selected.address}</p>}
                </div>
                <button type="button" onClick={() => pickMarker(selected)} className="min-h-9 px-2 text-xs font-semibold text-ink-muted">
                  {t("변경")}
                </button>
              </div>
            )}

            {!selected && (
              <>
                {markers.length > 4 && (
                  <div className="relative mb-2">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                    <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("저장한 장소 검색")} aria-label={t("저장한 장소 검색")} className="h-11 pl-10 text-sm" />
                  </div>
                )}
                {candidates.length === 0 ? (
                  <p className="rounded-2xl bg-fill px-4 py-3 text-sm text-ink-muted">
                    {t(query ? "검색 결과가 없어요." : "지도에 저장한 장소가 없어요. 새 장소를 찾거나 아래에 이름만 적어도 돼요.")}
                  </p>
                ) : (
                  <ul className="max-h-[232px] overflow-y-auto overscroll-contain rounded-2xl ring-1 ring-border">
                    {candidates.map((m) => (
                      <li key={m.id} className="border-b border-border/70 last:border-0">
                        <button type="button" onClick={() => pickMarker(m)} className="flex min-h-[56px] w-full items-center gap-3 px-3 text-left active:bg-fill">
                          <PlaceIcon m={m} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] font-semibold">{m.name}</span>
                            <span className="block truncate text-xs text-ink-muted">{t(CATEGORY_META[m.category].label)}{m.address ? ` · ${m.address}` : ""}</span>
                          </span>
                          {m.date_tag === date && <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">{t("이 날")}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}

            <div className="mt-3">
              <Label htmlFor="item-title">{t(selected ? "표시 이름" : meal ? "식당 이름 직접 입력" : "이름 직접 입력")}</Label>
              <Input id="item-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t(meal ? "예) 이치란 라멘" : "예) 센소지")} />
            </div>
          </section>
        )}

        {/* 식당 찾기 */}
        {meal && (
          <details className="group rounded-2xl bg-fill">
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-sm font-semibold">
              <Search className="h-4 w-4 text-ink-muted" />
              {t("타베로그에서 찾기 · 예약 정보")}
              <ChevronDown className="ml-auto h-4 w-4 text-ink-subtle transition-transform group-open:rotate-180" />
            </summary>
            <div className="flex flex-col gap-3 px-4 pb-4">
              <div className="grid grid-cols-2 gap-2">
                <Input aria-label={t("지역")} placeholder={t("지역 (예: 新宿)")} value={area} onChange={(e) => setArea(e.target.value)} className="h-11 bg-white text-sm" />
                <Input aria-label={t("키워드")} placeholder={t("키워드 (예: ラーメン)")} value={keyword} onChange={(e) => setKeyword(e.target.value)} className="h-11 bg-white text-sm" />
              </div>
              <Button asChild variant="outline">
                <a href={tabelogSearchUrl(area, keyword)} target="_blank" rel="noreferrer">
                  <ExternalLink />
                  {t("타베로그 검색 열기")}
                </a>
              </Button>
              <div>
                <Label htmlFor="tabelog-url">{t("가게 링크 (예약)")}</Label>
                <Input id="tabelog-url" type="url" inputMode="url" placeholder="https://tabelog.com/..." value={tabelogUrl} onChange={(e) => setTabelogUrl(e.target.value)} className="bg-white" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="tabelog-score">{t("점수")}</Label>
                  <Input id="tabelog-score" inputMode="decimal" placeholder="3.58" value={score} onChange={(e) => setScore(e.target.value.replace(/[^0-9.]/g, ""))} className="bg-white" />
                </div>
                <div>
                  <Label htmlFor="tabelog-budget">{t("예산대")}</Label>
                  <Input id="tabelog-budget" placeholder="¥1,000~1,999" value={budget} onChange={(e) => setBudget(e.target.value)} className="bg-white" />
                </div>
              </div>
            </div>
          </details>
        )}

        {item && (meal || !flight) && (
          <div className="flex flex-col gap-1 border-t border-border/70 pt-3">
            {meal && onCreatePoll && (
              <Button variant="ghost" className="justify-start" onClick={() => onCreatePoll(item)}>
                <Vote />
                {t("친구들과 투표로 정하기")}
              </Button>
            )}
            {!flight && (
              <Button
                variant="ghost"
                className="justify-start text-danger"
                onClick={async () => {
                  await onDelete(item);
                  onOpenChange(false);
                }}
              >
                <Trash2 />
                {t(meal ? "식당 비우기" : "일정에서 삭제")}
              </Button>
            )}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}

function TimeChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex h-10 shrink-0 items-center gap-1 rounded-xl px-3.5 text-sm font-semibold tabular transition-colors",
        active ? "bg-ink text-white" : "bg-fill text-ink"
      )}
    >
      {children}
    </button>
  );
}

function PlaceIcon({ m }: { m: Marker }) {
  const meta = CATEGORY_META[m.category];
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white" style={{ backgroundColor: meta.color }}>
      <meta.icon weight="fill" className="h-[18px] w-[18px]" />
    </span>
  );
}

