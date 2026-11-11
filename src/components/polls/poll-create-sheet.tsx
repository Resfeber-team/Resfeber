"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useMemo, useState } from "react";
import { MapPin, Plus, X } from "@/components/icons";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input, Label } from "@/components/ui/input";
import { useTrip } from "@/components/trip/trip-provider";
import { CATEGORY_META } from "@/lib/constants";
import { invalidate } from "@/hooks/use-live-query";
import { fromLocalInput } from "@/lib/datetime";
import { createClient } from "@/lib/supabase/client";
export type PollPreset = {
    markerIds?: string[];
    question?: string;
    scheduleItemId?: string | null;
    category?: string;
};
type Option = {
    label: string;
    markerId: string | null;
};
export function PollCreateSheet({ open, onOpenChange, preset }: {
    open: boolean;
    onOpenChange: (o: boolean) => void;
    preset?: PollPreset | null;
}) {
    const translateUI = useTranslation();
    const { trip, markers } = useTrip();
    const [question, setQuestion] = useState("");
    const [type, setType] = useState<"single" | "multiple">("single");
    const [deadline, setDeadline] = useState("");
    const [options, setOptions] = useState<Option[]>([]);
    const [custom, setCustom] = useState("");
    const [saving, setSaving] = useState(false);
    useEffect(() => {
        if (!open)
            return;
        setQuestion(preset?.question ?? "");
        setType("single");
        setDeadline("");
        setCustom("");
        setOptions((preset?.markerIds ?? [])
            .map((id) => markers.find((m) => m.id === id))
            .filter(Boolean)
            .map((m) => ({ label: m!.name, markerId: m!.id })));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, preset]);
    const suggestions = useMemo(() => (preset?.category ? markers.filter((m) => m.category === preset.category) : markers), [markers, preset?.category]);
    const toggleMarker = (id: string, name: string) => setOptions((prev) => (prev.some((o) => o.markerId === id) ? prev.filter((o) => o.markerId !== id) : [...prev, { label: name, markerId: id }]));
    const addCustom = () => {
        const label = custom.trim();
        if (!label)
            return;
        setOptions((prev) => [...prev, { label, markerId: null }]);
        setCustom("");
    };
    // 입력칸에 적어두고 + 를 누르지 않은 후보도 포함
    const pending = custom.trim();
    const finalOptions = pending && !options.some((o) => !o.markerId && o.label === pending) ? [...options, { label: pending, markerId: null }] : options;
    const save = async () => {
        if (!question.trim())
            return toast.error(translateUI("질문을 입력해 주세요."));
        if (finalOptions.length < 2 || finalOptions.length > 30)
            return toast.error(translateUI("후보를 2~30개 추가해 주세요."));
        setSaving(true);
        const supabase = createClient();
        if (deadline && new Date(deadline).getTime() <= Date.now()) {
            setSaving(false);
            return toast.error(translateUI("마감 시간은 지금 이후로 정해 주세요."));
        }
        const { error } = await supabase.rpc("create_trip_poll", {
            tid: trip.id,
            question: question.trim(),
            mode: type,
            deadline: deadline ? fromLocalInput(deadline) : null,
            schedule_id: preset?.scheduleItemId ?? null,
            options: finalOptions.map((o) => ({ label: o.label, marker_id: o.markerId })),
        });
        setSaving(false);
        if (error)
            return toast.error(translateUI("투표를 만들지 못했어요. 다시 시도해 주세요."));
        invalidate(`polls:${trip.id}`);
        toast.success(translateUI("투표를 만들었어요!"));
        onOpenChange(false);
    };
    return (<BottomSheet open={open} onOpenChange={onOpenChange} title={translateUI("새 투표")}>
      <div className="flex flex-col gap-5">
        <div>
          <Label htmlFor="poll-q">{translateUI("질문")}</Label>
          <Input id="poll-q" placeholder={translateUI("예) 둘째 날 저녁 어디서 먹을까?")} value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={80}/>
        </div>
        <div className="flex gap-2">
          <Chip selected={type === "single"} onClick={() => setType("single")}>{translateUI("단일 선택")}</Chip>
          <Chip selected={type === "multiple"} onClick={() => setType("multiple")}>{translateUI("복수 선택")}</Chip>
        </div>
        <div>
          <Label htmlFor="poll-deadline">{translateUI("마감 시간 (선택)")}</Label>
          <Input id="poll-deadline" type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)}/>
        </div>
        <div>
          <Label>{translateUI("후보")}</Label>
          {translateUI(options.length > 0 && (<ul className="mb-3 flex flex-col gap-2">
              {translateUI(options.map((o, i) => (<li key={`${o.label}-${i}`} className="flex min-h-touch items-center gap-2 rounded-xl bg-surface pl-4">
                  {translateUI(o.markerId && <MapPin className="h-4 w-4 text-secondary"/>)}
                  <span className="flex-1 font-semibold">{translateUI(o.label)}</span>
                  <button type="button" aria-label={translateUI("후보 삭제")} onClick={() => setOptions((prev) => prev.filter((_, j) => j !== i))} className="flex h-12 w-12 items-center justify-center text-ink-muted">
                    <X className="h-4 w-4"/>
                  </button>
                </li>)))}
            </ul>))}
          {translateUI(suggestions.length > 0 && (<div className="no-scrollbar -mx-5 mb-3 flex gap-2 overflow-x-auto px-5">
              {translateUI(suggestions.map((m) => (<Chip key={m.id} selected={options.some((o) => o.markerId === m.id)} color={CATEGORY_META[m.category].color} onClick={() => toggleMarker(m.id, m.name)}>
                  {translateUI(m.name)}
                </Chip>)))}
            </div>))}
          <div className="flex gap-2">
            <Input placeholder={translateUI(options.length ? "후보 하나 더 입력" : "후보 직접 입력")} enterKeyHint="enter" value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                addCustom();
            }
        }}/>
            <Button variant="soft" size="icon" aria-label={translateUI("후보 추가")} onClick={addCustom}>
              <Plus />
            </Button>
          </div>
        </div>
        <Button size="lg" onClick={save} disabled={saving || !question.trim() || finalOptions.length < 2}>
          {translateUI(saving ? "만드는 중…" : finalOptions.length < 2 ? `후보 ${2 - finalOptions.length}개 더 필요해요` : `후보 ${finalOptions.length}개로 투표 만들기`)}
        </Button>
      </div>
    </BottomSheet>);
}
