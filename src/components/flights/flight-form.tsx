"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useTrip } from "@/components/trip/trip-provider";
import { fromLocalInput, localDate, localTime, toLocalInput } from "@/lib/datetime";
import { createClient } from "@/lib/supabase/client";
import type { Flight } from "@/types/db";

type Props = { open: boolean; onOpenChange: (o: boolean) => void; flight?: Flight | null; onSaved?: () => void };

export function FlightFormSheet({ open, onOpenChange, flight, onSaved }: Props) {
  const { trip, me } = useTrip();
  const [airline, setAirline] = useState("");
  const [number, setNumber] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [dep, setDep] = useState("");
  const [arr, setArr] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAirline(flight?.airline ?? "");
    setNumber(flight?.flight_number ?? "");
    setFrom(flight?.departure_airport ?? "");
    setTo(flight?.arrival_airport ?? "");
    setDep(flight ? toLocalInput(flight.departure_time) : `${trip.start_date}T09:00`);
    setArr(flight ? toLocalInput(flight.arrival_time) : `${trip.start_date}T11:30`);
  }, [open, flight, trip.start_date]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!number.trim() || !from.trim() || !to.trim() || !dep || !arr) return;
    if (arr <= dep) {
      toast.error("도착 시간은 출발 시간 이후여야 해요.");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const payload = {
      airline: airline.trim() || null,
      flight_number: number.replace(/\s+/g, "").toUpperCase(),
      departure_airport: from.trim().toUpperCase(),
      arrival_airport: to.trim().toUpperCase(),
      departure_time: fromLocalInput(dep),
      arrival_time: fromLocalInput(arr),
    };
    const title = `${payload.flight_number} ${payload.departure_airport} → ${payload.arrival_airport}`;

    if (flight) {
      const { error } = await supabase.from("flights").update(payload).eq("id", flight.id);
      if (!error) {
        await supabase
          .from("schedule_items")
          .update({ date: localDate(payload.departure_time), time: localTime(payload.departure_time), title })
          .eq("flight_id", flight.id);
      }
      setSaving(false);
      if (error) return toast.error("수정하지 못했어요.");
    } else {
      const { data, error } = await supabase
        .from("flights")
        .insert({ ...payload, trip_id: trip.id, user_id: me.id })
        .select()
        .single();
      if (!error && data) {
        await supabase.from("schedule_items").insert({
          trip_id: trip.id,
          date: localDate(payload.departure_time),
          time: localTime(payload.departure_time),
          flight_id: data.id,
          title,
          type: "flight",
          order_index: 0,
        });
      }
      setSaving(false);
      if (error) return toast.error("항공편을 등록하지 못했어요.");
    }
    toast.success("항공편을 저장했어요.");
    onSaved?.();
    onOpenChange(false);
  };

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={flight ? "항공편 수정" : "항공편 추가"}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="f-airline">항공사</Label>
            <Input id="f-airline" placeholder="대한항공" value={airline} onChange={(e) => setAirline(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="f-number">편명</Label>
            <Input id="f-number" placeholder="KE705" value={number} onChange={(e) => setNumber(e.target.value)} required autoCapitalize="characters" />
          </div>
          <div>
            <Label htmlFor="f-from">출발 공항</Label>
            <Input id="f-from" placeholder="ICN" maxLength={4} value={from} onChange={(e) => setFrom(e.target.value)} required autoCapitalize="characters" />
          </div>
          <div>
            <Label htmlFor="f-to">도착 공항</Label>
            <Input id="f-to" placeholder="NRT" maxLength={4} value={to} onChange={(e) => setTo(e.target.value)} required autoCapitalize="characters" />
          </div>
        </div>
        <div>
          <Label htmlFor="f-dep">출발 시간</Label>
          <Input id="f-dep" type="datetime-local" value={dep} onChange={(e) => setDep(e.target.value)} required />
        </div>
        <div>
          <Label htmlFor="f-arr">도착 시간</Label>
          <Input id="f-arr" type="datetime-local" value={arr} min={dep} onChange={(e) => setArr(e.target.value)} required />
        </div>
        <Button type="submit" size="lg" disabled={saving}>
          {saving ? "저장 중…" : "저장"}
        </Button>
      </form>
    </BottomSheet>
  );
}
