"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Sparkles, Check, Loader2, Play } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select } from "@/components/ui/input";
import { BottomSheet } from "@/components/ui/sheet";
import { Card } from "@/components/ui/card";
import { useTrip } from "@/components/trip/trip-provider";
import { useAssistantAvailable, useAssistantRequest } from "@/hooks/use-assistant";
import { invalidate } from "@/hooks/use-live-query";
import { createClient } from "@/lib/supabase/client";
import { applyAssistantAction } from "@/lib/assistant-actions";
import { tripDays } from "@/lib/date";
import type { DiaryResult, PackingResult, PhraseResult, PlanResult } from "@/lib/assistant-types";
function RequestState({ busy, error, cancel }: {
    busy: boolean;
    error: string | null;
    cancel: () => void;
}) {
    const translateUI = useTranslation();
    return (<>
      {translateUI(busy && (<div role="status" className="flex items-center justify-between rounded-xl bg-fill p-3 text-sm">
          <span className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin"/>{translateUI("여행 정보를 살펴보고 있어요")}</span>
          <button type="button" className="min-h-11 px-2 font-semibold" onClick={cancel}>{translateUI("취소")}</button>
        </div>))}
      {translateUI(error && (<p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm text-danger">
          {translateUI(error)}{translateUI("아래 버튼으로 다시 시도할 수 있어요.")}</p>))}
    </>);
}
export function AutoPlanButton({ date }: {
    date: string;
}) {
    const translateUI = useTranslation();
    const { trip } = useTrip();
    const available = useAssistantAvailable();
    const [open, setOpen] = useState(false);
    const [wish, setWish] = useState("");
    const [saving, setSaving] = useState(false);
    const q = useAssistantRequest<PlanResult>("plan", trip.id);
    useEffect(() => {
        q.cancel();
        q.setResult(null);
        setOpen(false);
    }, [date]); // eslint-disable-line react-hooks/exhaustive-deps
    const apply = async () => {
        if (!q.result || saving)
            return;
        if (!window.confirm(translateUI(`${date}의 장소·식사 일정을 미리보기로 바꿀까요? 항공편과 체크인 일정은 유지돼요.`)))
            return;
        setSaving(true);
        const { error } = await createClient().rpc("apply_day_plan", {
            tid: trip.id,
            day: date,
            stops: q.result.stops,
        });
        setSaving(false);
        if (error)
            return void toast.error(translateUI("일정을 적용하지 못했어요. 다시 시도해 주세요."));
        invalidate(`schedule:${trip.id}`);
        invalidate(`markers:${trip.id}`);
        setOpen(false);
        toast.success(translateUI("일정에 반영했어요."));
    };
    if (!available)
        return null;
    return (<>
      <Button variant="soft" size="sm" onClick={() => setOpen(true)}>
        <Sparkles />{translateUI("자동 일정")}</Button>
      <BottomSheet open={open} onOpenChange={(v) => {
            setOpen(v);
            if (!v)
                q.cancel();
        }} title={translateUI("하루 일정 짜기")} description={translateUI(`${date} · 저장한 장소로 동선을 제안해요`)} footer={q.result ? (<Button className="w-full" disabled={saving || !q.result.stops.length} onClick={apply}>
              {translateUI(saving ? "적용 중…" : "이 일정으로 바꾸기")}
            </Button>) : undefined}>
        <div className="space-y-4">
          <Textarea aria-label={translateUI("일정 요청")} maxLength={300} placeholder={translateUI("예: 아침은 여유롭게, 실내 위주로 다니고 싶어요")} value={wish} onChange={(e) => setWish(e.target.value)}/>
          <RequestState {...q}/>
          <Button variant="soft" disabled={q.busy} onClick={() => q.run({ date, wish })}>
            {translateUI(q.result ? "다시 제안받기" : "일정 미리보기")}
          </Button>
          {translateUI(q.result && (<>
              <p className="text-sm leading-relaxed">{translateUI(q.result.summary)}</p>
              <p className="text-xs text-ink-muted">{translateUI("적용 시 이 날의 장소·식사 일정이 교체돼요. 이동시간과 영업시간은 직접 확인해 주세요.")}</p>
              <ol className="divide-y divide-border">
                {translateUI(q.result.stops.map((s, i) => (<li key={i} className="flex gap-3 py-3">
                    <span className="tabular font-semibold text-primary">{translateUI(s.time)}</span>
                    <div>
                      <p className="font-semibold">{translateUI(s.name)}</p>
                      <p className="text-xs text-ink-muted">{translateUI(s.note)}</p>
                    </div>
                  </li>)))}
              </ol>
              {translateUI(q.result.skipped.map((s) => (<p key={s.markerId} className="text-xs text-ink-muted">{translateUI("제외:")}{translateUI(s.name)} · {translateUI(s.reason)}
                </p>)))}
            </>))}
        </div>
      </BottomSheet>
    </>);
}
export function PackingButton() {
    const translateUI = useTranslation();
    const { trip } = useTrip();
    const available = useAssistantAvailable();
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const q = useAssistantRequest<PackingResult>("packing", trip.id);
    const generate = async () => {
        const result = await q.run();
        if (result)
            setSelected(Array.from(new Set(result.groups.flatMap((g) => g.items.map((i) => i.content)))));
    };
    const apply = async () => {
        if (saving || !selected.length)
            return;
        setSaving(true);
        try {
            await applyAssistantAction(trip.id, {
                id: crypto.randomUUID(),
                kind: "add_checklist",
                title: "여행 준비물",
                items: selected,
            });
            setOpen(false);
            toast.success(translateUI("공용 준비물 목록에 추가했어요."));
        }
        catch (e) {
            toast.error(translateUI((e as Error).message));
        }
        finally {
            setSaving(false);
        }
    };
    if (!available)
        return null;
    return (<>
      <Button variant="soft" onClick={() => setOpen(true)}>
        <Sparkles />{translateUI("준비물 추천")}</Button>
      <BottomSheet open={open} onOpenChange={(v) => {
            setOpen(v);
            if (!v)
                q.cancel();
        }} title={translateUI("챙길 물건 추천")} description={translateUI("여행지·날씨·항공편을 바탕으로 골라요")} footer={q.result ? (<Button className="w-full" disabled={saving || !selected.length} onClick={apply}>
              {translateUI(saving ? "추가 중…" : `선택한 ${selected.length}개 공용 목록에 추가`)}
            </Button>) : undefined}>
        <div className="space-y-4">
          <RequestState {...q}/>
          <Button variant="soft" disabled={q.busy} onClick={generate}>
            {translateUI(q.result ? "다시 추천받기" : "준비물 추천받기")}
          </Button>
          {translateUI(q.result?.groups.map((g) => (<section key={g.name}>
              <h3 className="mb-1 font-bold">{translateUI(g.name)}</h3>
              {translateUI(g.items.map((i) => (<label key={i.content} className="flex min-h-12 items-center gap-3 border-b border-border py-2">
                  <input type="checkbox" className="h-5 w-5 accent-primary" checked={selected.includes(i.content)} onChange={(e) => setSelected((p) => (e.target.checked ? [...p, i.content] : p.filter((v) => v !== i.content)))}/>
                  <span>
                    <span className="block text-sm font-semibold">{translateUI(i.content)}</span>
                    <span className="text-xs text-ink-muted">{translateUI(i.reason)}</span>
                  </span>
                </label>)))}
            </section>)))}
          {translateUI(q.result && <p className="text-xs text-ink-muted">{translateUI(q.result.note)}</p>)}
        </div>
      </BottomSheet>
    </>);
}
export function PhraseHelper() {
    const translateUI = useTranslation();
    const { trip } = useTrip();
    const [query, setQuery] = useState("");
    const q = useAssistantRequest<PhraseResult>("phrases", trip.id);
    useEffect(() => () => window.speechSynthesis?.cancel(), []);
    return (<div className="space-y-4">
      <p className="text-sm text-ink-muted">{translateUI("하고 싶은 말을 적으면 현지어와 읽는 법을 알려드려요.")}</p>
      <div className="flex flex-wrap gap-2">
        {translateUI(["식당에서 주문하고 싶어요", "역으로 가는 길을 묻고 싶어요", "카드 결제가 가능한가요?", "응급 도움을 요청하고 싶어요"].map((s) => (<button type="button" key={s} className="min-h-11 rounded-full border border-border px-3 text-xs" onClick={() => {
                setQuery(s);
                q.run({ query: s });
            }}>
            {translateUI(s)}
          </button>)))}
      </div>
      <form onSubmit={(e) => {
            e.preventDefault();
            q.run({ query });
        }} className="flex gap-2">
        <Input aria-label={translateUI("번역할 말")} maxLength={200} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={translateUI("알레르기가 있다고 말하고 싶어요")}/>
        <Button disabled={!query.trim() || q.busy}>{translateUI("번역")}</Button>
      </form>
      <RequestState {...q}/>
      {translateUI(q.result && (<>
          <h2 className="font-bold">{translateUI(q.result.language)}</h2>
          {translateUI(q.result.phrases.map((p, i) => (<Card key={i}>
              <p className="text-sm text-ink-muted">{translateUI(p.korean)}</p>
              <p className="mt-2 break-words text-2xl font-bold" lang={q.result!.lang}>
                {translateUI(p.local)}
              </p>
              <p className="mt-1 text-sm text-primary">{translateUI(p.pronunciation)}</p>
              <Button variant="ghost" className="mt-2" onClick={() => {
                    if (!("speechSynthesis" in window))
                        return void toast.error(translateUI("이 기기에서는 음성 재생을 지원하지 않아요."));
                    window.speechSynthesis.cancel();
                    const speech = new SpeechSynthesisUtterance(p.local);
                    speech.lang = q.result!.lang;
                    speech.onerror = () => toast.error(translateUI("이 언어의 음성을 재생할 수 없어요."));
                    window.speechSynthesis.speak(speech);
                }}>
                <Play />{translateUI("발음 듣기")}</Button>
            </Card>)))}
          {translateUI(q.result.tips.map((tip, i) => (<p key={i} className="text-sm text-ink-muted">
              {translateUI(tip)}
            </p>)))}
        </>))}
    </div>);
}
export function DayStory() {
    const translateUI = useTranslation();
    const { trip } = useTrip();
    const available = useAssistantAvailable();
    const days = tripDays(trip.start_date, trip.end_date);
    const [date, setDate] = useState(days[0] ?? "");
    const q = useAssistantRequest<DiaryResult>("diary", trip.id);
    if (!available)
        return null;
    return (<Card className="mt-6 space-y-3 print:hidden">
      <h2 className="text-lg font-bold">{translateUI("하루 여행 기록")}</h2>
      <p className="text-sm text-ink-muted">{translateUI("일정과 사진 설명으로 하루를 정리해요.")}</p>
      <div className="flex gap-2">
        <Select aria-label={translateUI("기록 날짜")} value={date} onChange={(e) => {
            q.cancel();
            q.setResult(null);
            setDate(e.target.value);
        }}>
          {translateUI(days.map((d) => (<option key={d}>{translateUI(d)}</option>)))}
        </Select>
        <Button disabled={!date || q.busy} onClick={() => q.run({ date })}>{translateUI("기록 만들기")}</Button>
      </div>
      <RequestState {...q}/>
      {translateUI(q.result && (<div className="space-y-2">
          <h3 className="font-bold">{translateUI(q.result.title)}</h3>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{translateUI(q.result.summary)}</p>
          {translateUI(q.result.highlights.map((s, i) => (<p key={i} className="flex gap-2 text-sm">
              <Check className="h-4 w-4 shrink-0 text-primary"/>
              {translateUI(s)}
            </p>)))}
          <Button variant="soft" onClick={async () => {
                try {
                    await navigator.clipboard.writeText([q.result!.title, q.result!.summary, ...q.result!.highlights].join("\n"));
                    toast.success(translateUI("기록을 복사했어요."));
                }
                catch {
                    toast.error(translateUI("복사할 수 없어요."));
                }
            }}>{translateUI("기록 복사")}</Button>
        </div>))}
    </Card>);
}
