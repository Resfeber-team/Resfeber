"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Plane, Plus } from "@/components/icons";
import { toast } from "sonner";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState } from "@/components/ui/card";
import { UserAvatar } from "@/components/user-avatar";
import { FlightCard } from "@/components/flights/flight-card";
import { FlightFormSheet } from "@/components/flights/flight-form";
import { FlightStatusPanel } from "@/components/flights/flight-status";
import { useTrip } from "@/components/trip/trip-provider";
import { useFlights } from "@/hooks/use-trip-data";
import { createClient } from "@/lib/supabase/client";
import type { Flight } from "@/types/db";

export default function FlightsPage() {
  const { trip, me, memberById, memberName } = useTrip();
  const { data: flights, setData } = useFlights(trip.id);
  const [editing, setEditing] = useState<Flight | null>(null);
  const [open, setOpen] = useState(false);

  const mine = flights.filter((f) => f.user_id === me.id);
  const others = flights.filter((f) => f.user_id !== me.id);
  const sameAsMine = (f: Flight) =>
    mine.some((m) => m.flight_number === f.flight_number && m.departure_time.slice(0, 10) === f.departure_time.slice(0, 10));

  const remove = async (f: Flight) => {
    if (!window.confirm(`${f.flight_number} 항공편을 삭제할까요?`)) return;
    setData((prev) => prev.filter((x) => x.id !== f.id));
    const { error } = await createClient().from("flights").delete().eq("id", f.id);
    if (error) toast.error("삭제하지 못했어요.");
  };

  return (
    <TabPage withAction>
      <PageHeader title="항공편" back={`/trips/${trip.id}/more`} />

      <section>
        <h2 className="mb-3 text-sm font-bold text-ink-muted">내 항공편</h2>
        {mine.length === 0 ? (
          <Card>
            <EmptyState icon={<Plane className="h-8 w-8" />} title="등록된 항공편이 없어요" description="항공편을 등록하면 일정에 자동으로 표시돼요." />
          </Card>
        ) : (
          <ul className="flex flex-col gap-3">
            {mine.map((f) => (
              <li key={f.id}>
                <FlightCard
                  flight={f}
                  footer={<FlightStatusPanel flight={f} />}
                  onEdit={() => {
                    setEditing(f);
                    setOpen(true);
                  }}
                  onDelete={() => remove(f)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-sm font-bold text-ink-muted">친구들 항공편</h2>
        {others.length === 0 ? (
          <p className="text-sm text-ink-muted">아직 친구들이 등록한 항공편이 없어요.</p>
        ) : (
          <ul className="overflow-hidden rounded-2xl bg-white ring-1 ring-border/60">
            {others.map((f) => {
              const member = memberById(f.user_id);
              return (
                <li key={f.id} className="flex min-h-[64px] items-center gap-3 border-b border-border/60 px-4 py-3 last:border-0">
                  <UserAvatar id={f.user_id} name={member?.profile?.display_name} src={member?.profile?.avatar_url} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {memberName(f.user_id)}{" "}
                      {sameAsMine(f) && <Badge className="ml-1 bg-success/15 text-success">같은 편</Badge>}
                    </p>
                    <p className="text-sm text-ink-muted">
                      {f.flight_number} · {f.departure_airport} → {f.arrival_airport} · {format(new Date(f.departure_time), "M/d HH:mm")}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="fixed inset-x-0 bottom-nav-offset z-20 mx-auto max-w-lg px-4">
        <Button
          size="lg"
          className="w-full shadow-lg"
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus />
          항공편 추가
        </Button>
      </div>
      <FlightFormSheet open={open} onOpenChange={setOpen} flight={editing} />
    </TabPage>
  );
}
