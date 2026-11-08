"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { ActionBar } from "@/components/layout/action-bar";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Sparkles, Check, Loader2 } from "@/components/icons";
import { useTrip } from "@/components/trip/trip-provider";
import { useAssistantAvailable } from "@/hooks/use-assistant";
import { applyAssistantAction } from "@/lib/assistant-actions";
import type { AssistantAction, ChatEvent } from "@/lib/assistant-types";
type Turn = {
    id: string;
    role: "user" | "assistant";
    text: string;
    actions: {
        action: AssistantAction;
        applied: boolean;
    }[];
};
const STARTERS = ["내일 비 오면 어디 갈까?", "오늘 일정 동선 최적화", "근처 저녁 추천", "남은 예산 정리"];
function ActionCard({ item, apply, busy }: {
    item: Turn["actions"][number];
    apply: () => void;
    busy: boolean;
}) {
    const translateUI = useTranslation();
    const a = item.action;
    const title = a.kind === "add_place" ? a.place.name : a.kind === "add_schedule" ? `${a.date} ${a.time ?? ""} ${a.title}` : a.title;
    return (<div className="mt-3 rounded-xl border border-border bg-white p-3 text-ink">
      <p className="font-semibold">{translateUI(title)}</p>
      <p className="mt-1 text-xs text-ink-muted">{translateUI(a.kind === "add_checklist" ? a.items.join(" · ") : (a.reason ?? "확인한 뒤 여행에 추가해 주세요."))}</p>
      <Button size="sm" variant="soft" className="mt-2" disabled={item.applied || busy} onClick={apply}>
        {translateUI(item.applied ? (<>
            <Check />{translateUI("적용됨")}</>) : busy ? ("적용 중…") : ("여행에 적용"))}
      </Button>
    </div>);
}
export default function AssistantPage() {
    const translateUI = useTranslation();
    const { trip, me } = useTrip();
    const available = useAssistantAvailable();
    const key = `rf:assistant:${me.id}:${trip.id}`;
    const [turns, setTurns] = useState<Turn[]>([]);
    const [input, setInput] = useState("");
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [applying, setApplying] = useState<string | null>(null);
    const controller = useRef<AbortController | null>(null);
    const tail = useRef<HTMLDivElement>(null);
    useEffect(() => {
        try {
            const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
            if (Array.isArray(saved))
                setTurns(saved
                    .filter((t) => t && typeof t.id === "string" && ["user", "assistant"].includes(t.role) && typeof t.text === "string" && Array.isArray(t.actions))
                    .slice(-40));
        }
        catch { }
        return () => controller.current?.abort();
    }, [key]);
    useEffect(() => {
        if (!busy && turns.length) {
            try {
                localStorage.setItem(key, JSON.stringify(turns.slice(-40)));
            }
            catch { }
        }
    }, [key, turns, busy]);
    useEffect(() => {
        tail.current?.scrollIntoView({ block: "end" });
    }, [turns, status]);
    const send = async (text: string) => {
        if (!text.trim() || busy || !available)
            return;
        const abort = new AbortController();
        controller.current = abort;
        const history = [
            ...turns,
            {
                id: crypto.randomUUID(),
                role: "user" as const,
                text: text.trim(),
                actions: [],
            },
        ];
        const answerId = crypto.randomUUID();
        setTurns([...history, { id: answerId, role: "assistant", text: "", actions: [] }]);
        setInput("");
        setBusy(true);
        setError(null);
        setStatus("여행 정보를 확인하고 있어요");
        const event = (e: ChatEvent) => {
            if (e.t === "status")
                setStatus(e.v);
            if (e.t === "error")
                setError(e.v);
            if (e.t === "text") {
                setStatus("");
                setTurns((p) => p.map((t) => (t.id === answerId ? { ...t, text: t.text + e.v } : t)));
            }
            if (e.t === "action")
                setTurns((p) => p.map((t) => t.id === answerId
                    ? {
                        ...t,
                        actions: [...t.actions, { action: e.v, applied: false }],
                    }
                    : t));
        };
        try {
            const response = await fetch("/api/assistant", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tripId: trip.id,
                    messages: history.map(({ role, text }) => ({ role, text })),
                }),
                signal: abort.signal,
            });
            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "답변을 가져오지 못했어요.");
            }
            const reader = response.body?.getReader();
            if (!reader)
                throw new Error("응답을 읽지 못했어요.");
            const decoder = new TextDecoder();
            let pending = "";
            let doneEvent = false;
            const consume = (line: string) => {
                if (line.trim()) {
                    const e = JSON.parse(line) as ChatEvent;
                    if (e.t === "done")
                        doneEvent = true;
                    event(e);
                }
            };
            while (true) {
                const { value, done } = await reader.read();
                if (done)
                    break;
                pending += decoder.decode(value, { stream: true });
                const lines = pending.split("\n");
                pending = lines.pop() ?? "";
                lines.forEach(consume);
            }
            pending += decoder.decode();
            if (pending.trim())
                consume(pending);
            if (!doneEvent)
                throw new Error("응답이 중간에 끊겼어요. 다시 질문해 주세요.");
        }
        catch (e) {
            if (!abort.signal.aborted)
                setError(e instanceof Error ? e.message : "연결을 확인해 주세요.");
        }
        finally {
            if (controller.current === abort) {
                controller.current = null;
                setBusy(false);
                setStatus("");
            }
        }
    };
    const apply = async (id: string, item: Turn["actions"][number]) => {
        if (applying || item.applied)
            return;
        setApplying(item.action.id);
        try {
            await applyAssistantAction(trip.id, item.action);
            setTurns((p) => p.map((t) => t.id === id
                ? {
                    ...t,
                    actions: t.actions.map((a) => (a.action.id === item.action.id ? { ...a, applied: true } : a)),
                }
                : t));
            toast.success(translateUI("여행에 반영했어요."));
        }
        catch (e) {
            toast.error(translateUI((e as Error).message));
        }
        finally {
            setApplying(null);
        }
    };
    return (<TabPage withAction>
      <PageHeader title={translateUI("여행 비서")} back={`/trips/${trip.id}/more`}/>
      <p className="mb-4 text-sm text-ink-muted">{translateUI("저장한 여행 정보로 함께 계획해요. 변경 사항은 확인한 뒤 적용해요.")}</p>
      {translateUI(!available && (<p role="status" className="rounded-xl bg-fill p-3 text-sm">{translateUI("온라인 연결과 비서 설정을 확인하고 있어요. 사용할 수 없으면 잠시 후 다시 열어 주세요.")}</p>))}
      {translateUI(!turns.length && (<div className="space-y-2 py-6">
          <Sparkles className="mb-3 h-7 w-7 text-primary"/>
          {translateUI(STARTERS.map((s) => (<button type="button" key={s} className="block min-h-12 w-full rounded-xl border border-border bg-white px-4 text-left text-sm font-semibold disabled:opacity-50" disabled={!available} onClick={() => send(s)}>
              {translateUI(s)}
            </button>)))}
        </div>))}
      <div className="space-y-5" aria-live="polite">
        {translateUI(turns.map((t) => (<article key={t.id} className={t.role === "user" ? "ml-8 rounded-2xl bg-primary/10 p-4" : "mr-3 py-1"}>
            <p className="mb-1 text-xs font-semibold text-ink-muted">{translateUI(t.role === "user" ? "나" : "여행 비서")}</p>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{translateUI(t.text)}</p>
            {translateUI(t.actions.map((a) => (<ActionCard key={a.action.id} item={a} apply={() => apply(t.id, a)} busy={applying === a.action.id}/>)))}
          </article>)))}
        {translateUI(busy && (<p className="flex items-center gap-2 text-sm text-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin"/>
            {translateUI(status || "답변 중이에요")}
          </p>))}
        {translateUI(error && (<div role="alert" className="space-y-2 rounded-xl bg-danger/10 p-3 text-sm text-danger">
            <p>{translateUI(error)}</p>
            <Button variant="outline" size="sm" disabled={busy} onClick={() => {
                const last = [...turns].reverse().find((t) => t.role === "user");
                if (last)
                    send(last.text);
            }}>{translateUI("다시 시도")}</Button>
          </div>))}
        <div ref={tail}/>
      </div>
      <ActionBar className="bg-background py-2">
        <form className="flex w-full gap-2" onSubmit={(e) => {
            e.preventDefault();
            send(input);
        }}>
          <Input aria-label={translateUI("여행 질문")} value={input} maxLength={4000} onChange={(e) => setInput(e.target.value)} placeholder={translateUI("여행에 대해 물어보세요")}/>
          {translateUI(busy ? (<Button type="button" variant="outline" onClick={() => controller.current?.abort()}>{translateUI("중단")}</Button>) : (<Button aria-label={translateUI("질문 보내기")} disabled={!input.trim() || !available}>
              <Send />
            </Button>))}
        </form>
      </ActionBar>
    </TabPage>);
}
