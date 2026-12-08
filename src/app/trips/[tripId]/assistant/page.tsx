"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import Link from "next/link";
import { useVisualViewport } from "@/hooks/use-visual-viewport";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import { Send, Sparkles, Check, ChevronLeft, X } from "@/components/icons";
import { useTrip } from "@/components/trip/trip-provider";
import { useAssistantAvailable } from "@/hooks/use-assistant";
import { applyAssistantAction } from "@/lib/assistant-actions";
import type { AssistantAction, ChatEvent, PlaceCard } from "@/lib/assistant-types";
import { RichText } from "@/components/assistant/rich-text";
import { AssistantPlaceCard } from "@/components/assistant/place-card";
type Turn = {
    id: string;
    role: "user" | "assistant";
    text: string;
    places?: PlaceCard[];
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
    const { trip } = useTrip();
    const available = useAssistantAvailable();
    const viewport=useVisualViewport();
    const [turns, setTurns] = useState<Turn[]>([]);
    const [input, setInput] = useState("");
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [applying, setApplying] = useState<string | null>(null);
    const controller = useRef<AbortController | null>(null);
    const scroller=useRef<HTMLDivElement>(null);
    const composer=useRef<HTMLTextAreaElement>(null);
    useEffect(()=>{if(!input&&composer.current)composer.current.style.height="40px";},[input]);
    const follow=useRef(true);
    const textFrame=useRef(0);
    useEffect(()=>{
      const clear=()=>{controller.current?.abort();cancelAnimationFrame(textFrame.current);setTurns([]);setInput("");setBusy(false);setError(null);setStatus("");};
      try{Object.keys(localStorage).filter(k=>k.startsWith("rf:assistant:")).forEach(k=>localStorage.removeItem(k));}catch{}
      const previous=document.documentElement.style.overflow;document.documentElement.style.overflow="hidden";
      window.addEventListener("pagehide",clear);
      return()=>{controller.current?.abort();cancelAnimationFrame(textFrame.current);window.removeEventListener("pagehide",clear);document.documentElement.style.overflow=previous;};
    },[]);
    useLayoutEffect(()=>{if(follow.current&&scroller.current)scroller.current.scrollTop=scroller.current.scrollHeight;},[turns,status,viewport?.height]);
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
        follow.current=true;
        const answerId = crypto.randomUUID();
        let buffered="";
        const flush=()=>{cancelAnimationFrame(textFrame.current);textFrame.current=0;if(!buffered||abort.signal.aborted)return;const text=buffered;buffered="";setTurns(p=>p.map(t=>t.id===answerId?{...t,text:t.text+text}:t));};
        setTurns([...history, { id: answerId, role: "assistant", text: "", actions: [] }]);
        setInput("");
        setBusy(true);
        setError(null);
        setStatus("여행 정보를 확인하고 있어요");
        const event = (e: ChatEvent) => {
            if(abort.signal.aborted)return;
            if (e.t === "status")
                setStatus(e.v);
            if (e.t === "error")
                setError(e.v);
            if (e.t === "text") {
                setStatus("");
                buffered+=e.v;
                if(!textFrame.current)textFrame.current=requestAnimationFrame(flush);
            }
            if (e.t === "places")
                setTurns((p) => p.map((t) => t.id === answerId ? { ...t, places: [...(t.places ?? []), ...e.v] } : t));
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
            flush();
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
    return <main className="fixed inset-x-0 top-0 z-30 mx-auto flex h-dvh max-w-lg flex-col overflow-hidden bg-background" style={viewport?{top:viewport.top,height:viewport.height}:undefined}>
      <header className="flex shrink-0 items-center gap-2 border-b border-border bg-white px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <Link href={`/trips/${trip.id}/more`} aria-label={translateUI("뒤로")} className="flex h-11 w-11 items-center justify-center rounded-full"><ChevronLeft className="h-5 w-5"/></Link>
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Sparkles className="h-5 w-5"/></span>
        <div className="min-w-0 flex-1"><h1 className="font-bold">{translateUI("여행 비서")}</h1><p className="truncate text-xs text-ink-muted">{trip.name}</p></div>
        {turns.length>0&&<button aria-label={translateUI("새 대화")} className="min-h-11 px-3 text-xs font-semibold text-ink-muted" onClick={()=>{controller.current?.abort();setTurns([]);setError(null);setInput("");follow.current=true;}}>{translateUI("새 대화")}</button>}
      </header>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6 [overflow-anchor:none]" onScroll={e=>{const el=e.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<80;}}>
        {!turns.length&&<div className="mx-auto flex max-w-sm flex-col gap-5 py-8"><div><p className="text-2xl font-bold leading-snug">{translateUI("어떤 여행을 계획할까요?")}</p><p className="mt-2 text-sm leading-relaxed text-ink-muted">{translateUI("저장한 장소와 일정으로 함께 계획해요. 변경은 확인한 뒤 적용해요.")}</p></div><div className="grid grid-cols-2 gap-2">{STARTERS.map(text=><button type="button" key={text} disabled={!available} onClick={()=>send(text)} className="min-h-20 rounded-2xl border border-border/80 bg-white p-3 text-left text-sm font-medium leading-relaxed disabled:opacity-50">{translateUI(text)}</button>)}</div></div>}
        <div className="space-y-6">{turns.map(turn=><article key={turn.id} className={turn.role==="user"?"ml-auto w-fit max-w-[85%] rounded-[20px] rounded-br-md bg-primary px-4 py-3 text-white":"mr-2 min-w-0"}>
          {turn.role==="assistant"&&<p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink-muted"><Sparkles className="h-3.5 w-3.5 text-primary"/>{translateUI("여행 비서")}</p>}
          {busy&&turn.id===turns[turns.length-1]?.id&&!turn.text&&!turn.actions.length&&!turn.places?.length?<ThinkingSkeleton status={translateUI(status||"답변 중이에요")}/>:turn.text&&<div className="animate-fade-in"><RichText text={turn.text} trailing={busy&&turn.id===turns[turns.length-1]?.id?<span aria-hidden className="ml-1 inline-block h-3 w-3 translate-y-px animate-pulse rounded-full bg-ink/70"/>:null}/></div>}
          {!!turn.places?.length&&<div className="mt-3 space-y-2.5">{turn.places.map(p=><AssistantPlaceCard key={p.placeId??p.name} place={p}/>)}</div>}
          {turn.actions.map(item=><ActionCard key={item.action.id} item={item} apply={()=>apply(turn.id,item)} busy={applying===item.action.id}/>)}</article>)}
          {busy&&status&&(turns[turns.length-1]?.text||turns[turns.length-1]?.places?.length)&&<p role="status" className="text-xs"><ShimmerText>{translateUI(status)}</ShimmerText></p>}
          {error&&<div role="alert" className="rounded-2xl bg-danger/5 p-4 text-sm text-danger"><p>{translateUI(error)}</p><button className="mt-2 min-h-11 font-semibold underline" disabled={busy} onClick={()=>{const last=[...turns].reverse().find(t=>t.role==="user");if(last)send(last.text);}}>{translateUI("다시 시도")}</button></div>}
        </div>
      </div>
      <footer className="shrink-0 border-t border-border bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_20px_rgba(15,23,42,0.03)]">
        {!available&&<p role="status" className="mb-2 text-xs text-ink-muted">{translateUI("온라인 연결과 비서 설정을 확인하고 있어요.")}</p>}
        <form className="flex items-end gap-2 rounded-2xl border border-border bg-fill/60 p-2" onSubmit={e=>{e.preventDefault();send(input);}}>
          <textarea ref={composer} rows={1} aria-label={translateUI("여행 질문")} value={input} maxLength={4000} onChange={e=>{setInput(e.target.value);e.target.style.height="auto";e.target.style.height=Math.min(128,e.target.scrollHeight)+"px";}} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send(input);}}} placeholder={translateUI("여행에 대해 물어보세요")} className="max-h-32 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-base leading-6 outline-none"/>
          {busy?<button type="button" aria-label={translateUI("중단")} onClick={()=>controller.current?.abort()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink text-white"><X className="h-4 w-4"/></button>:<button aria-label={translateUI("질문 보내기")} disabled={!input.trim()||!available} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white disabled:bg-border disabled:text-ink-subtle"><Send className="h-4 w-4"/></button>}
        </form>
        <p className="mt-2 text-center text-[10px] text-ink-subtle">{translateUI("화면을 나가면 대화가 사라져요.")}</p>
      </footer>
    </main>;
}

/** 답변 대기 중 텍스트 위를 빛이 훑고 지나가는 효과 */
function ShimmerText({children}:{children:React.ReactNode}){
    return <span className="bg-[linear-gradient(90deg,#94a3b8_0%,#94a3b8_35%,#1e293b_50%,#94a3b8_65%,#94a3b8_100%)] bg-[length:200%_100%] bg-clip-text font-medium text-transparent animate-text-shimmer motion-reduce:animate-none motion-reduce:text-ink-muted">{children}</span>;
}
/** 첫 토큰 전까지 보여주는 스켈레톤 */
function ThinkingSkeleton({status}:{status:string}){
    const bar="h-3 rounded-full bg-[linear-gradient(90deg,#e2e8f0_0%,#f1f5f9_50%,#e2e8f0_100%)] bg-[length:200%_100%] animate-skeleton-wave motion-reduce:animate-none";
    return <div role="status" aria-live="polite" className="animate-fade-in space-y-3">
      <p className="text-[15px] leading-7"><ShimmerText>{status}</ShimmerText></p>
      <div className="space-y-2.5" aria-hidden><div className={`${bar} w-[92%]`}/><div className={`${bar} w-[78%] [animation-delay:120ms]`}/><div className={`${bar} w-[55%] [animation-delay:240ms]`}/></div>
    </div>;
}
