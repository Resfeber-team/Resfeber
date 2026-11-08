"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useState } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import { ko } from "date-fns/locale";
import { CalendarPlus, Check, Clock, Lock, MapPin, Trash2, Trophy } from "@/components/icons";
import { toast } from "sonner";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { useTrip } from "@/components/trip/trip-provider";
import { DateTagSelect } from "@/components/map/date-tag-select";
import { createClient } from "@/lib/supabase/client";
import { invalidate } from "@/hooks/use-live-query";
import { cn } from "@/lib/utils";
import type { Poll, PollOption } from "@/types/db";
export function isPollOpen(p: Poll) {
    return !p.closed && (!p.deadline || new Date(p.deadline) > new Date());
}
export function PollCard({ poll }: {
    poll: Poll;
}) {
    const translateUI = useTranslation();
    const { trip, me, memberById, memberName, markers } = useTrip();
    const [busy, setBusy] = useState(false);
    const [applyDate, setApplyDate] = useState<string | null>(null);
    const [applying, setApplying] = useState(false);
    const supabase = createClient();
    const open = isPollOpen(poll);
    const options = poll.poll_options ?? [];
    const votes = (o: PollOption) => o.poll_votes ?? [];
    const voters = new Set(options.flatMap((o) => votes(o).map((v) => v.user_id)));
    const max = Math.max(0, ...options.map((o) => votes(o).length));
    const winners = max > 0 ? options.filter((o) => votes(o).length === max) : [];
    const vote = async (o: PollOption) => {
        if (!open || busy)
            return;
        setBusy(true);
        const { error } = await supabase.rpc("cast_vote", { oid: o.id });
        setBusy(false);
        if (error)
            toast.error(translateUI("투표하지 못했어요."));
        else
            invalidate(`polls:${trip.id}`);
    };
    const close = async () => {
        const { error } = await supabase.from("polls").update({ closed: true }).eq("id", poll.id);
        if (error)
            toast.error(translateUI("마감하지 못했어요."));
    };
    const remove = async () => {
        if (!window.confirm(translateUI("투표를 삭제할까요?")))
            return;
        const { error } = await supabase.from("polls").delete().eq("id", poll.id);
        if (error)
            toast.error(translateUI("삭제하지 못했어요."));
    };
    const applyWinner = async () => {
        const winner = winners[0];
        if (!winner)
            return;
        const marker = markers.find((m) => m.id === winner.marker_id);
        if (poll.schedule_item_id) {
            const { error } = await supabase.from("schedule_items").update({ title: winner.label, marker_id: winner.marker_id }).eq("id", poll.schedule_item_id);
            if (error)
                return toast.error(translateUI("일정에 반영하지 못했어요."));
            toast.success(translateUI("일정에 반영했어요."));
            return;
        }
        const date = applyDate ?? marker?.date_tag ?? null;
        if (!date) {
            setApplying(true);
            return;
        }
        const { error } = await supabase.from("schedule_items").insert({
            trip_id: trip.id,
            date,
            title: winner.label,
            marker_id: winner.marker_id,
            type: marker?.category === "hotel" ? "checkin" : "spot",
            order_index: 9999,
        });
        if (error)
            return toast.error(translateUI("일정에 추가하지 못했어요."));
        if (marker && marker.date_tag !== date)
            await supabase.from("markers").update({ date_tag: date }).eq("id", marker.id);
        setApplying(false);
        toast.success(translateUI("일정에 추가했어요."));
    };
    return (<Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-base font-bold">{translateUI(poll.question)}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <Badge>{translateUI(poll.type === "single" ? "단일 선택" : "복수 선택")}</Badge>
            {translateUI(open ? (poll.deadline && (<span className="inline-flex items-center gap-1 font-semibold text-accent">
                  <Clock className="h-3.5 w-3.5"/>
                  {translateUI(formatDistanceToNowStrict(new Date(poll.deadline), {
                locale: ko,
            }))}{translateUI(" ")}{translateUI("후 마감")}</span>)) : (<span className="inline-flex items-center gap-1 font-semibold">
                <Lock className="h-3.5 w-3.5"/>{translateUI("마감됨")}</span>))}
            <span>
              {translateUI(memberName(poll.created_by))} · {translateUI(voters.size)}{translateUI("명 참여")}</span>
          </div>
        </div>
        {translateUI(poll.created_by === me.id && (<button type="button" aria-label={translateUI("투표 삭제")} onClick={remove} className="flex h-10 w-10 shrink-0 items-center justify-center text-ink-muted">
            <Trash2 className="h-4 w-4"/>
          </button>))}
      </div>

      <ul className="flex flex-col gap-2">
        {translateUI(options.map((o) => {
            const count = votes(o).length;
            const mine = votes(o).some((v) => v.user_id === me.id);
            const pct = voters.size ? Math.round((count / voters.size) * 100) : 0;
            const isWinner = !open && winners.some((w) => w.id === o.id);
            return (<li key={o.id}>
              <button type="button" disabled={!open || busy} onClick={() => vote(o)} aria-pressed={mine} className={cn("relative flex min-h-touch w-full items-center gap-2 overflow-hidden rounded-xl px-3 text-left ring-1", mine ? "ring-2 ring-primary" : "ring-border", isWinner && "ring-2 ring-accent")}>
                <span className={cn("absolute inset-y-0 left-0 transition-all", isWinner ? "bg-accent/20" : "bg-surface")} style={{ width: `${pct}%` }}/>
                <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
                  {translateUI(mine ? (<Check className="h-5 w-5 text-primary"/>) : isWinner ? (<Trophy className="h-5 w-5 text-accent"/>) : o.marker_id ? (<MapPin className="h-4 w-4 text-secondary"/>) : null)}
                </span>
                <span className="relative flex-1 py-2 font-semibold">{translateUI(o.label)}</span>
                <span className="relative flex -space-x-2">
                  {translateUI(votes(o)
                    .slice(0, 3)
                    .map((v) => {
                    const m = memberById(v.user_id);
                    return <UserAvatar key={v.user_id} id={v.user_id} name={m?.profile?.display_name} src={m?.profile?.avatar_url} size={22}/>;
                }))}
                </span>
                <span className="relative w-10 text-right text-sm font-bold text-primary">{translateUI(count)}</span>
              </button>
            </li>);
        }))}
      </ul>

      {translateUI(open ? (<Button variant="ghost" size="sm" onClick={close}>
          <Lock />{translateUI("지금 마감하기")}</Button>) : (winners.length > 0 && (<div className="flex flex-col gap-2 rounded-xl bg-accent/10 p-3">
            <p className="text-sm font-bold">
              🏆 {translateUI(winners.map((w) => w.label).join(", "))} {translateUI(winners.length > 1 && "(동점)")}
            </p>
            {translateUI(applying && <DateTagSelect value={applyDate} onChange={setApplyDate}/>)}
            <Button size="sm" variant="secondary" onClick={applyWinner} disabled={applying && !applyDate}>
              <CalendarPlus />
              {translateUI(poll.schedule_item_id ? "식사 슬롯에 반영" : "일정에 추가")}
            </Button>
          </div>)))}
    </Card>);
}
