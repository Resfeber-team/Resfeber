"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { CURRENCIES } from "@/lib/constants";
import { currencyForCountry } from "@/lib/country-currency";
import { createClient } from "@/lib/supabase/client";
import { generateInviteCode } from "@/lib/utils";
import type { Trip } from "@/types/db";
type Props = {
    trip?: Trip;
    onSaved?: (trip: Trip) => void;
};
async function geocode(q: string) {
    try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        return data.result as {
            lat: number;
            lng: number;
            countryCode: string | null;
        } | null;
    }
    catch {
        return null;
    }
}
export function TripForm({ trip, onSaved }: Props) {
    const translateUI = useTranslation();
    const router = useRouter();
    const [name, setName] = useState(trip?.name ?? "");
    const [destination, setDestination] = useState(trip?.destination ?? "");
    const [startDate, setStartDate] = useState(trip?.start_date ?? "");
    const [endDate, setEndDate] = useState(trip?.end_date ?? "");
    const [currency, setCurrency] = useState(trip?.currency ?? "JPY");
    const [currencyTouched, setCurrencyTouched] = useState(Boolean(trip));
    const [saving, setSaving] = useState(false);
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() || !startDate || !endDate)
            return;
        if (endDate < startDate) {
            toast.error(translateUI("귀국일은 출발일 이후여야 해요."));
            return;
        }
        setSaving(true);
        const supabase = createClient();
        let coords: {
            dest_lat: number | null;
            dest_lng: number | null;
        } = {
            dest_lat: trip?.dest_lat ?? null,
            dest_lng: trip?.dest_lng ?? null,
        };
        let nextCurrency = currency;
        const destChanged = destination.trim() && destination.trim() !== (trip?.destination ?? "");
        if (destChanged) {
            const geo = await geocode(destination.trim());
            if (geo) {
                coords = { dest_lat: geo.lat, dest_lng: geo.lng };
                const guessed = currencyForCountry(geo.countryCode);
                if (guessed && !currencyTouched)
                    nextCurrency = guessed;
            }
        }
        const payload = {
            name: name.trim(),
            destination: destination.trim() || null,
            start_date: startDate,
            end_date: endDate,
            currency: nextCurrency,
            ...coords,
        };
        if (trip) {
            const { data, error } = await supabase.from("trips").update(payload).eq("id", trip.id).select().single();
            setSaving(false);
            if (error)
                return toast.error(translateUI("저장하지 못했어요."));
            toast.success(translateUI("여행방 정보를 수정했어요."));
            onSaved?.(data as Trip);
            router.refresh();
            return;
        }
        const { data: { user }, } = await supabase.auth.getUser();
        if (!user) {
            setSaving(false);
            router.push("/login");
            return;
        }
        const { data, error } = await supabase
            .from("trips")
            .insert({ ...payload, invite_code: generateInviteCode(), created_by: user.id })
            .select()
            .single();
        setSaving(false);
        if (error || !data)
            return toast.error(translateUI("여행방을 만들지 못했어요."));
        toast.success(translateUI("여행방을 만들었어요!"));
        router.push(`/trips/${data.id}/map`);
        router.refresh();
    };
    return (<form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div>
        <Label htmlFor="trip-name">{translateUI("여행 이름")}</Label>
        <Input id="trip-name" placeholder={translateUI("예) 도쿄 먹방 여행")} value={name} onChange={(e) => setName(e.target.value)} required maxLength={40}/>
      </div>
      <div>
        <Label htmlFor="trip-dest">{translateUI("여행지")}</Label>
        <Input id="trip-dest" placeholder={translateUI("예) 일본 도쿄")} value={destination} onChange={(e) => setDestination(e.target.value)} maxLength={60}/>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="trip-start">{translateUI("출발일")}</Label>
          <Input id="trip-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required/>
        </div>
        <div>
          <Label htmlFor="trip-end">{translateUI("귀국일")}</Label>
          <Input id="trip-end" type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} required/>
        </div>
      </div>
      <div>
        <Label htmlFor="trip-currency">{translateUI("현지 통화")}</Label>
        <select id="trip-currency" className="field" value={currency} onChange={(e) => {
            setCurrency(e.target.value);
            setCurrencyTouched(true);
        }}>
          {translateUI(CURRENCIES.map((c) => (<option key={c.code} value={c.code}>
              {translateUI(c.code)} · {translateUI(c.label)}
            </option>)))}
        </select>
      </div>
      <Button type="submit" size="lg" disabled={saving}>
        {translateUI(saving ? "저장 중…" : trip ? "저장하기" : "여행방 만들기")}
      </Button>
    </form>);
}
