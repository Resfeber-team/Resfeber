"use client";

import { useEffect, useState } from "react";
import { differenceInCalendarDays, format } from "date-fns";
import { ko } from "date-fns/locale";
import { Pencil, PlaneLanding, PlaneTakeoff, Trash2 } from "@/components/icons";
import { Badge, Card } from "@/components/ui/card";
import { countdown } from "@/lib/datetime";
import type { Flight } from "@/types/db";

function useNow(interval = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), interval);
    return () => clearInterval(t);
  }, [interval]);
  return now;
}

export function FlightCountdown({ departure }: { departure: string }) {
  const now = useNow();
  const dep = new Date(departure);
  const left = countdown(dep, now);
  if (!left) return <Badge className="bg-ink-muted/10 text-ink-muted">출발 완료</Badge>;
  const d = differenceInCalendarDays(dep, now);
  return (
    <div className="text-right">
      <p className="text-2xl font-bold text-accent">{d === 0 ? "D-DAY" : `D-${d}`}</p>
      <p className="text-xs font-semibold text-ink-muted">
        {left.days > 0 && `${left.days}일 `}
        {left.hours}시간 {left.minutes}분 남음
      </p>
    </div>
  );
}

export function FlightCard({
  flight,
  onEdit,
  onDelete,
  footer,
  compact,
}: {
  flight: Flight;
  onEdit?: () => void;
  onDelete?: () => void;
  footer?: React.ReactNode;
  compact?: boolean;
}) {
  const dep = new Date(flight.departure_time);
  const arr = new Date(flight.arrival_time);
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-ink-muted">{flight.airline ?? "항공편"}</p>
          <p className="flex items-center gap-1.5 text-lg font-bold">
            <PlaneTakeoff className="h-5 w-5 text-secondary" />
            {flight.flight_number}
          </p>
        </div>
        {!compact && <FlightCountdown departure={flight.departure_time} />}
      </div>
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <p className="text-2xl font-bold">{flight.departure_airport}</p>
          <p className="text-xs text-ink-muted">{format(dep, "M/d (EEE) HH:mm", { locale: ko })}</p>
        </div>
        <div className="flex flex-1 items-center gap-1 text-light">
          <span className="h-px flex-1 bg-light" />
          <PlaneLanding className="h-4 w-4" />
          <span className="h-px flex-1 bg-light" />
        </div>
        <div className="flex-1 text-right">
          <p className="text-2xl font-bold">{flight.arrival_airport}</p>
          <p className="text-xs text-ink-muted">{format(arr, "M/d (EEE) HH:mm", { locale: ko })}</p>
        </div>
      </div>
      {footer}
      {(onEdit || onDelete) && (
        <div className="flex justify-end gap-1 border-t border-border/60 pt-2">
          {onEdit && (
            <button type="button" onClick={onEdit} className="flex h-10 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-ink-muted active:bg-surface">
              <Pencil className="h-4 w-4" />
              수정
            </button>
          )}
          {onDelete && (
            <button type="button" onClick={onDelete} className="flex h-10 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-danger active:bg-danger/10">
              <Trash2 className="h-4 w-4" />
              삭제
            </button>
          )}
        </div>
      )}
    </Card>
  );
}
