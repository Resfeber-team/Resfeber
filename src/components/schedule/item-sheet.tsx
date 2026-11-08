"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useMemo, useState } from "react";
import { ExternalLink, MapPin, Plus, Trash2 } from "@/components/icons";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input, Label } from "@/components/ui/input";
import { useTrip } from "@/components/trip/trip-provider";
import { CATEGORY_META } from "@/lib/constants";
import { hhmm } from "@/lib/datetime";
import { isMeal, SCHEDULE_META, tabelogSearchUrl } from "@/lib/schedule";
import type { Marker, ScheduleItem, ScheduleType } from "@/types/db";
export type ItemDraft = Omit<ScheduleItem, "id" | "trip_id" | "order_index"> & {
    id?: string;
};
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
};
export function ScheduleItemSheet({ open, onOpenChange, date, item, onSave, onDelete, onAddPlace, onCreatePoll, pendingMarkerId }: Props) {
    const translateUI = useTranslation();
    const { trip, markers } = useTrip();
    const [type, setType] = useState<ScheduleType>("spot");
    const [time, setTime] = useState("");
    const [title, setTitle] = useState("");
    const [markerId, setMarkerId] = useState<string | null>(null);
    const [tabelogUrl, setTabelogUrl] = useState("");
    const [score, setScore] = useState("");
    const [budget, setBudget] = useState("");
    const [area, setArea] = useState("");
    const [keyword, setKeyword] = useState("");
    const [saving, setSaving] = useState(false);
    useEffect(() => {
        if (!open)
            return;
        setType(item?.type ?? "spot");
        setTime(hhmm(item?.time) ?? "");
        setTitle(item?.title ?? "");
        setMarkerId(item?.marker_id ?? null);
        setTabelogUrl(item?.tabelog_url ?? "");
        setScore(item?.tabelog_score != null ? String(item.tabelog_score) : "");
        setBudget(item?.tabelog_budget ?? "");
        setArea(trip.destination ?? "");
        setKeyword(item?.type === "breakfast" ? "モーニング" : item?.type === "lunch" ? "ラーメン" : item?.type === "dinner" ? "居酒屋" : "");
    }, [open, item, trip.destination]);
    useEffect(() => {
        if (pendingMarkerId) {
            setMarkerId(pendingMarkerId);
            const m = markers.find((x) => x.id === pendingMarkerId);
            if (m)
                setTitle(m.name);
        }
    }, [pendingMarkerId, markers]);
    const meal = isMeal(type);
    const flight = type === "flight";
    const candidateMarkers = useMemo(() => {
        const pool = meal ? markers.filter((m) => m.category === "restaurant") : type === "checkin" ? markers.filter((m) => m.category === "hotel") : markers;
        return [...pool].sort((a, b) => Number(b.date_tag === date) - Number(a.date_tag === date));
    }, [markers, meal, type, date]);
    const pickMarker = (m: Marker) => {
        if (markerId === m.id) {
            setMarkerId(null);
            return;
        }
        setMarkerId(m.id);
        setTitle(m.name);
    };
    const submit = async () => {
        if (!meal && !flight && !title.trim() && !markerId) {
            toast.error(translateUI("장소를 고르거나 제목을 입력해 주세요."));
            return;
        }
        const parsedScore = score ? Number(score) : null;
        setSaving(true);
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
        setSaving(false);
        onOpenChange(false);
    };
    const heading = item ? SCHEDULE_META[item.type].label : "일정 추가";
    return (<BottomSheet open={open} onOpenChange={onOpenChange} title={translateUI(heading)}>
      <div className="flex flex-col gap-5">
        {translateUI(!item && (<div className="flex gap-2">
            {translateUI((["spot", "checkin"] as ScheduleType[]).map((t) => (<Chip key={t} selected={type === t} onClick={() => setType(t)}>
                {translateUI((() => {
                    const Icon = SCHEDULE_META[t].icon;
                    return <Icon weight="duotone"/>;
                })())}
                {translateUI(SCHEDULE_META[t].label)}
              </Chip>)))}
          </div>))}

        <div className="grid grid-cols-[120px_1fr] gap-3">
          <div>
            <Label htmlFor="item-time">{translateUI("시간")}</Label>
            <Input id="item-time" type="time" value={time} onChange={(e) => setTime(e.target.value)}/>
          </div>
          <div>
            <Label htmlFor="item-title">{translateUI(meal ? "식당 이름" : "제목")}</Label>
            <Input id="item-title" value={title} disabled={flight} onChange={(e) => setTitle(e.target.value)} placeholder={translateUI(meal ? "예) 이치란 라멘" : "예) 센소지")}/>
          </div>
        </div>

        {translateUI(meal && (<div className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
            <p className="text-sm font-bold">{translateUI("타베로그에서 찾기")}</p>
            <div className="grid grid-cols-2 gap-2">
              <Input aria-label={translateUI("지역")} placeholder={translateUI("지역 (예: 新宿)")} value={area} onChange={(e) => setArea(e.target.value)}/>
              <Input aria-label={translateUI("키워드")} placeholder={translateUI("키워드 (예: ラーメン)")} value={keyword} onChange={(e) => setKeyword(e.target.value)}/>
            </div>
            <Button asChild variant="secondary">
              <a href={tabelogSearchUrl(area, keyword)} target="_blank" rel="noreferrer">
                <ExternalLink />{translateUI("타베로그 검색 열기")}</a>
            </Button>
            <div>
              <Label htmlFor="tabelog-url">{translateUI("가게 링크 (예약)")}</Label>
              <Input id="tabelog-url" type="url" inputMode="url" placeholder="https://tabelog.com/..." value={tabelogUrl} onChange={(e) => setTabelogUrl(e.target.value)}/>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="tabelog-score">{translateUI("점수")}</Label>
                <Input id="tabelog-score" inputMode="decimal" placeholder="3.58" value={score} onChange={(e) => setScore(e.target.value.replace(/[^0-9.]/g, ""))}/>
              </div>
              <div>
                <Label htmlFor="tabelog-budget">{translateUI("예산대")}</Label>
                <Input id="tabelog-budget" placeholder="¥1,000~1,999" value={budget} onChange={(e) => setBudget(e.target.value)}/>
              </div>
            </div>
          </div>))}

        {translateUI(!flight && (<div>
            <div className="mb-1.5 flex items-center justify-between">
              <Label className="mb-0">{translateUI("지도 장소 연결")}</Label>
              {translateUI(onAddPlace && (<button type="button" onClick={() => onAddPlace(meal ? "restaurant" : type === "checkin" ? "hotel" : "spot")} className="inline-flex h-10 items-center gap-1 text-sm font-semibold text-secondary">
                  <Plus className="h-4 w-4"/>{translateUI("새 장소")}</button>))}
            </div>
            {translateUI(candidateMarkers.length === 0 ? (<p className="text-sm text-ink-muted">{translateUI("연결할 장소가 없어요. 지도에서 장소를 먼저 추가해 보세요.")}</p>) : (<div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
                {translateUI(candidateMarkers.map((m) => (<Chip key={m.id} selected={markerId === m.id} color={CATEGORY_META[m.category].color} onClick={() => pickMarker(m)}>
                    <MapPin className="h-4 w-4"/>
                    {translateUI(m.name)}
                  </Chip>)))}
              </div>))}
          </div>))}

        <Button size="lg" onClick={submit} disabled={saving}>
          {translateUI(saving ? "저장 중…" : "저장")}
        </Button>

        {translateUI(item && meal && onCreatePoll && (<Button variant="soft" onClick={() => onCreatePoll(item)}>{translateUI("🗳 친구들과 투표로 정하기")}</Button>))}

        {translateUI(item && !flight && (<Button variant="ghost" className="text-danger" onClick={async () => {
                await onDelete(item);
                onOpenChange(false);
            }}>
            <Trash2 />
            {translateUI(meal ? "식당 비우기" : "일정에서 삭제")}
          </Button>))}
      </div>
    </BottomSheet>);
}
