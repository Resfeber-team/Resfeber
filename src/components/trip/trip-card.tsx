import Link from "next/link";
import { ChevronRight, MapPin, Users } from "lucide-react";
import { Badge } from "@/components/ui/card";
import { dDay, formatRange, tripStatus } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { Trip } from "@/types/db";

export function TripCard({ trip, memberCount }: { trip: Trip; memberCount: number }) {
  const status = tripStatus(trip.start_date, trip.end_date);
  return (
    <Link
      href={`/trips/${trip.id}/map`}
      className={cn(
        "flex min-h-touch items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-border/60 transition active:scale-[0.99]",
        status === "past" && "opacity-75"
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-base font-bold">{trip.name}</p>
          {status === "upcoming" && <Badge className="bg-accent/15 text-accent">{dDay(trip.start_date)}</Badge>}
          {status === "ongoing" && <Badge className="bg-success/15 text-success">여행 중</Badge>}
        </div>
        <p className="mt-1 text-sm text-ink-muted">{formatRange(trip.start_date, trip.end_date)}</p>
        <div className="mt-2 flex items-center gap-3 text-xs text-ink-muted">
          {trip.destination && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {trip.destination}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            {memberCount}명
          </span>
        </div>
      </div>
      <ChevronRight className="h-5 w-5 text-light" />
    </Link>
  );
}
