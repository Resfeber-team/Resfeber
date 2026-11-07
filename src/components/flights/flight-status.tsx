"use client";

import { useState } from "react";
import { Loader2, Radar } from "@/components/icons";
import { toast } from "sonner";
import type { FlightStatus } from "@/app/api/flight-status/route";
import { localDate } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import type { Flight } from "@/types/db";

const STATUS_META: Record<string, { label: string; className: string }> = {
  scheduled: { label: "예정", className: "bg-secondary/15 text-secondary" },
  active: { label: "운항 중", className: "bg-success/15 text-success" },
  landed: { label: "도착", className: "bg-success/15 text-success" },
  cancelled: { label: "결항", className: "bg-danger/15 text-danger" },
  incident: { label: "이상 발생", className: "bg-danger/15 text-danger" },
  diverted: { label: "회항", className: "bg-accent/15 text-accent" },
};

export function FlightStatusPanel({ flight }: { flight: Flight }) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<FlightStatus | null | undefined>(undefined);

  const check = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/flight-status?flight=${flight.flight_number}&date=${localDate(flight.departure_time)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatus(data.status ?? null);
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "조회하지 못했어요.");
    } finally {
      setLoading(false);
    }
  };

  if (status === undefined) {
    return (
      <button type="button" onClick={check} disabled={loading} className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-surface text-sm font-semibold text-primary">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />}
        실시간 운항 상태 조회
      </button>
    );
  }
  if (status === null) return <p className="rounded-xl bg-surface px-3 py-2 text-xs text-ink-muted">아직 운항 정보가 없어요. 출발일 가까이 다시 확인해 주세요.</p>;

  const meta = STATUS_META[status.status] ?? { label: status.status, className: "bg-surface text-ink" };
  const delay = status.departure.delay ?? 0;
  return (
    <div className="rounded-xl bg-surface p-3 text-sm">
      <div className="flex items-center gap-2">
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", meta.className)}>{meta.label}</span>
        {delay > 0 && <span className="text-xs font-bold text-accent">{delay}분 지연</span>}
        <button type="button" onClick={check} className="ml-auto text-xs font-semibold text-secondary">
          {loading ? "조회 중…" : "새로고침"}
        </button>
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        <dt className="text-ink-muted">출발 터미널 · 게이트</dt>
        <dd className="text-right font-semibold">
          {status.departure.terminal ?? "-"} · {status.departure.gate ?? "-"}
        </dd>
        <dt className="text-ink-muted">도착 터미널 · 수하물</dt>
        <dd className="text-right font-semibold">
          {status.arrival.terminal ?? "-"} · {status.arrival.baggage ?? "-"}
        </dd>
      </dl>
    </div>
  );
}
