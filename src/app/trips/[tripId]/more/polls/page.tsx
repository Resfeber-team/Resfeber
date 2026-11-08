"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { ActionBar } from "@/components/layout/action-bar";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Vote } from "@/components/icons";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, ErrorState, Skeleton } from "@/components/ui/card";
import { PollCard, isPollOpen } from "@/components/polls/poll-card";
import { PollCreateSheet, type PollPreset } from "@/components/polls/poll-create-sheet";
import { useTrip } from "@/components/trip/trip-provider";
import { usePolls } from "@/hooks/use-trip-data";
export default function PollsPage() {
    const translateUI = useTranslation();
    const { trip } = useTrip();
    const router = useRouter();
    const params = useSearchParams();
    const { data: polls, loading, error, refresh } = usePolls(trip.id);
    const [open, setOpen] = useState(false);
    const [preset, setPreset] = useState<PollPreset | null>(null);
    useEffect(() => {
        const marker = params.get("marker");
        const item = params.get("item");
        if (!marker && !item)
            return;
        setPreset({
            markerIds: marker ? [marker] : [],
            scheduleItemId: item,
            question: params.get("q") ?? "",
            category: params.get("category") ?? undefined,
        });
        setOpen(true);
        router.replace(`/trips/${trip.id}/more/polls`);
    }, [params, router, trip.id]);
    const active = polls.filter(isPollOpen);
    const done = polls.filter((p) => !isPollOpen(p));
    return (<TabPage withAction>
      <PageHeader title={translateUI("투표")} back={`/trips/${trip.id}/more`}/>
      {translateUI(Boolean(error) && <ErrorState onRetry={() => refresh()}/>)}
      {translateUI(loading && !polls.length ? (<Skeleton className="h-48"/>) : polls.length === 0 ? (<Card>
          <EmptyState icon={<Vote className="h-8 w-8"/>} title={translateUI("진행 중인 투표가 없어요")} description={translateUI("갈 곳, 먹을 곳을 친구들과 투표로 정해 보세요.")} action={<Button onClick={() => {
                    setPreset(null);
                    setOpen(true);
                }}>
                <Plus />{translateUI("첫 투표 만들기")}</Button>}/>
        </Card>) : (<div className="flex flex-col gap-6">
          {translateUI(active.length > 0 && (<section className="flex flex-col gap-3">
              <h2 className="text-sm font-bold text-ink-muted">{translateUI("진행 중")}</h2>
              {translateUI(active.map((p) => (<PollCard key={p.id} poll={p}/>)))}
            </section>))}
          {translateUI(done.length > 0 && (<section className="flex flex-col gap-3">
              <h2 className="text-sm font-bold text-ink-muted">{translateUI("마감")}</h2>
              {translateUI(done.map((p) => (<PollCard key={p.id} poll={p}/>)))}
            </section>))}
        </div>))}
      <ActionBar>
        <Button size="lg" className="w-full shadow-lg" onClick={() => {
            setPreset(null);
            setOpen(true);
        }}>
          <Plus />{translateUI("새 투표")}</Button>
      </ActionBar>
      <PollCreateSheet open={open} onOpenChange={setOpen} preset={preset}/>
    </TabPage>);
}
