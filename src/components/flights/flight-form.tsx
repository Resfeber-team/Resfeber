"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useRef, useState } from "react";
import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Field, FormSection, Input, Segmented } from "@/components/ui/input";
import { ArrowDownUp, Barcode, Loader2, Scan, SealCheck } from "@/components/icons";
import { useTrip } from "@/components/trip/trip-provider";
import { fetchFlightStatus } from "@/components/flights/flight-status";
import type { ScanResult } from "@/components/flights/flight-scanner";
import type { Cabin } from "@/lib/bcbp";
import { airlineInfo, CABIN_LABEL, utcToZonedWall, zonedWallToUtc } from "@/lib/flight";
import { fromLocalInput, localDate, localTime, toLocalInput } from "@/lib/datetime";
import { createClient } from "@/lib/supabase/client";
import type { BarcodeFormat, Flight } from "@/types/db";
type Props = {
    open: boolean;
    onOpenChange: (o: boolean) => void;
    flight?: Flight | null;
    /** 탑승권 스캔 결과로 미리 채우기 */
    scan?: ScanResult | null;
    /** 폼 안에서 스캐너 열기 요청 */
    onScan?: () => void;
    onSaved?: (f: Flight) => void;
};
const CABINS = (Object.keys(CABIN_LABEL) as Cabin[]).map((c) => ({ value: c, label: CABIN_LABEL[c] }));
/** UTC 시각을 공항 현지 날짜 기준으로 days 만큼 옮긴다 */
function shiftInZone(iso: string, timeZone: string | null | undefined, days: number) {
    if (!days)
        return new Date(iso);
    const wall = timeZone ? utcToZonedWall(iso, timeZone) : null;
    if (wall && timeZone) {
        const movedDate = format(addDays(parseISO(wall.slice(0, 10)), days), "yyyy-MM-dd");
        const moved = zonedWallToUtc(`${movedDate}${wall.slice(10)}`, timeZone);
        if (moved)
            return moved;
    }
    return addDays(new Date(iso), days);
}
const FORMAT_LABEL: Record<BarcodeFormat, string> = { pdf417: "PDF417", aztec: "Aztec", qrcode: "QR", datamatrix: "Data Matrix" };
export function FlightFormSheet({ open, onOpenChange, flight, scan, onScan, onSaved }: Props) {
    const translateUI = useTranslation();
    const { trip, me } = useTrip();
    const [airline, setAirline] = useState("");
    const [number, setNumber] = useState("");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [dep, setDep] = useState("");
    const [arr, setArr] = useState("");
    const [seat, setSeat] = useState("");
    const [cabin, setCabin] = useState<Cabin>("economy");
    const [pnr, setPnr] = useState("");
    const [name, setName] = useState("");
    const [barcode, setBarcode] = useState<{
        text: string;
        format: BarcodeFormat | null;
    } | null>(null);
    const [leg, setLeg] = useState(0);
    const [timeHint, setTimeHint] = useState<"loading" | "filled" | "manual" | null>(null);
    const [saving, setSaving] = useState(false);
    /** 사용자가 직접 고친 칸 (늦게 온 시간표 응답이 덮어쓰지 않도록) */
    const edited = useRef(new Set<string>());
    // 기본값 / 기존 항공편
    useEffect(() => {
        if (!open)
            return;
        setAirline(flight?.airline ?? "");
        setNumber(flight?.flight_number ?? "");
        setFrom(flight?.departure_airport ?? "");
        setTo(flight?.arrival_airport ?? "");
        setDep(flight ? toLocalInput(flight.departure_time) : `${trip.start_date}T09:00`);
        setArr(flight ? toLocalInput(flight.arrival_time) : `${trip.start_date}T11:30`);
        setSeat(flight?.seat ?? "");
        setCabin(((flight?.cabin as Cabin) || "economy") as Cabin);
        setPnr(flight?.booking_ref ?? "");
        setName(flight?.passenger_name ?? "");
        setBarcode(flight?.barcode_text ? { text: flight.barcode_text, format: flight.barcode_format ?? null } : null);
        setLeg(0);
        setTimeHint(null);
        edited.current.clear();
    }, [open, flight, trip.start_date]);
    // 스캔 결과 적용
    useEffect(() => {
        if (!open || !scan)
            return;
        edited.current.clear();
        setBarcode({ text: scan.text, format: scan.format });
        const l = scan.bcbp?.legs[leg];
        if (!scan.bcbp || !l) {
            if (!flight)
                setTimeHint(null);
            return;
        }
        setNumber(l.flight);
        setFrom(l.from);
        setTo(l.to);
        // 구간을 바꾸면 이전 구간 값이 남지 않도록 항상 덮어쓴다
        setSeat(l.seat ?? "");
        setCabin(l.cabin ?? "economy");
        setPnr(l.pnr ?? "");
        setName(scan.bcbp.passengerName);
        const known = airlineInfo(l.flight)?.name;
        if (known)
            setAirline(known);
        // 탑승권에는 시간이 없어서, 날짜만 채우고 운항 시간표를 조회해 본다
        if (!l.date)
            return;
        const sameDay = flight && localDate(flight.departure_time) === l.date;
        if (sameDay)
            return;
        const date = l.date;
        setDep(`${date}T09:00`);
        setArr(`${date}T11:30`);
        setTimeHint("loading");
        const ctrl = new AbortController();
        fetchFlightStatus(l.flight, date, ctrl.signal)
            .then(({ status }) => {
            if (ctrl.signal.aborted)
                return;
            const sDep = status?.departure.scheduled;
            const sArr = status?.arrival.scheduled;
            if (!status || !sDep || !sArr)
                return setTimeHint("manual");
            // 다른 날짜 운항 정보면 공항 현지 시각 그대로 날짜만 옮긴다 (서머타임은 그 날짜 기준으로 다시 계산)
            const shift = status.flight_date ? differenceInCalendarDays(parseISO(date), parseISO(status.flight_date)) : 0;
            const nextDep = shiftInZone(sDep, status.departure.timezone, shift);
            const nextArr = shiftInZone(sArr, status.arrival.timezone, shift);
            // 사용자가 직접 고친 칸은 건드리지 않는다
            if (!edited.current.has("dep"))
                setDep(toLocalInput(nextDep.toISOString()));
            if (!edited.current.has("arr"))
                setArr(toLocalInput(nextArr.toISOString()));
            if (!known && status.airline && !edited.current.has("airline"))
                setAirline(status.airline);
            setTimeHint("filled");
        })
            .catch(() => {
            if (!ctrl.signal.aborted)
                setTimeHint("manual");
        });
        // 폼을 닫거나 구간·스캔·대상이 바뀌면 늦게 온 응답은 버린다
        return () => ctrl.abort();
    }, [open, scan, leg, flight]);
    const swap = () => {
        setFrom(to);
        setTo(from);
    };
    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!number.trim() || !from.trim() || !to.trim() || !dep || !arr) {
            toast.error(translateUI("편명, 공항, 시간을 모두 입력해 주세요."));
            return;
        }
        if (arr <= dep) {
            toast.error(translateUI("도착 시간은 출발 시간 이후여야 해요."));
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
            seat: seat.trim().toUpperCase() || null,
            cabin,
            booking_ref: pnr.trim().toUpperCase() || null,
            passenger_name: name.trim().toUpperCase() || null,
            barcode_text: barcode?.format ? barcode.text : null,
            barcode_format: barcode?.format ?? null,
        };
        const title = `${payload.flight_number} ${payload.departure_airport} → ${payload.arrival_airport}`;
        let saved: Flight | null = null;
        if (flight) {
            // 편명이나 출발 시각이 바뀌면 이전 운항 정보(예정·지연 시각, 게이트)는 맞지 않으니 비우고 다시 조회한다
            const changedFlight = flight.flight_number !== payload.flight_number || new Date(flight.departure_time).getTime() !== new Date(payload.departure_time).getTime();
            const { data, error } = await supabase
                .from("flights")
                .update(changedFlight ? { ...payload, status_json: null, status_checked_at: null } : payload)
                .eq("id", flight.id)
                .select()
                .single();
            if (!error) {
                if (changedFlight) {
                    try {
                        localStorage.removeItem(`rf:gate-seen:${flight.id}`);
                    }
                    catch {
                        // 무시
                    }
                }
                await supabase
                    .from("schedule_items")
                    .update({ date: localDate(payload.departure_time), time: localTime(payload.departure_time), title })
                    .eq("flight_id", flight.id);
            }
            setSaving(false);
            if (error)
                return toast.error(translateUI("수정하지 못했어요."));
            saved = data as Flight;
        }
        else {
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
            if (error)
                return toast.error(translateUI("항공편을 등록하지 못했어요."));
            saved = data as Flight;
        }
        toast.success(translateUI(barcode?.format ? "탑승권까지 저장했어요." : "항공편을 저장했어요."));
        if (saved)
            onSaved?.(saved);
        onOpenChange(false);
    };
    const legs = scan?.bcbp?.legs ?? [];
    return (<BottomSheet open={open} onOpenChange={onOpenChange} title={translateUI(flight ? "항공편 수정" : scan?.bcbp ? "탑승권 확인" : "항공편 추가")} description={translateUI(scan?.bcbp ? "스캔한 정보를 확인하고 저장해 주세요." : undefined)} footer={<Button type="submit" form="flight-form" size="lg" className="w-full" disabled={saving}>
          {translateUI(saving ? <Loader2 className="animate-spin"/> : null)}
          {translateUI(saving ? "저장 중…" : "저장")}
        </Button>}>
      <form id="flight-form" onSubmit={save} className="flex flex-col gap-6">
        {/* 바코드 연결 상태 */}
        {translateUI(barcode ? (<div className="flex items-center gap-3 rounded-2xl bg-success/[0.08] px-4 py-3">
            <SealCheck className="h-6 w-6 shrink-0 text-success" weight="fill"/>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{translateUI(barcode.format ? "탑승권 바코드가 연결됐어요" : "바코드를 읽었어요")}</p>
              <p className="truncate text-xs text-ink-muted">
                {translateUI(scan && !scan.bcbp && scan.text === barcode.text
                ? "항공편 정보는 읽지 못했어요. 직접 입력해 주세요"
                : barcode.format
                    ? `${FORMAT_LABEL[barcode.format]} · 공항에서 바로 보여줄 수 있어요`
                    : "지원하지 않는 바코드 형식이에요")}
              </p>
            </div>
            <button type="button" onClick={() => setBarcode(null)} className="press h-11 shrink-0 rounded-xl px-3 text-[13px] font-semibold text-ink-muted active:bg-black/5">{translateUI("해제")}</button>
          </div>) : (onScan && (<button type="button" onClick={onScan} className="press flex items-center gap-3 rounded-2xl bg-brand-soft px-4 py-3.5 text-left ring-1 ring-primary/10">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                <Scan className="h-6 w-6" weight="bold"/>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold">{translateUI("탑승권 스캔해서 채우기")}</span>
                <span className="block text-xs text-ink-muted">{translateUI("카메라나 스크린샷으로 한 번에 입력해요")}</span>
              </span>
            </button>)))}

        {translateUI(legs.length > 1 && (<Field label={translateUI("구간 선택")} hint={translateUI("환승 탑승권이에요. 저장할 구간을 골라 주세요.")}>
            <Segmented value={String(leg)} onChange={(v) => setLeg(Number(v))} options={legs.map((l, i) => ({ value: String(i), label: `${l.from}→${l.to}` }))}/>
          </Field>))}

        <FormSection title={translateUI("항공편")}>
          <div className="grid grid-cols-2 gap-3">
            <Field label={translateUI("편명")} htmlFor="f-number">
              <Input id="f-number" placeholder="KE705" value={number} onChange={(e) => setNumber(e.target.value)} required autoCapitalize="characters" autoComplete="off"/>
            </Field>
            <Field label={translateUI("항공사")} htmlFor="f-airline">
              <Input id="f-airline" placeholder={translateUI("대한항공")} value={airline} onChange={(e) => {
            edited.current.add("airline");
            setAirline(e.target.value);
        }}/>
            </Field>
          </div>
          <div className="flex items-end gap-2">
            <Field label={translateUI("출발 공항")} htmlFor="f-from" className="flex-1">
              <Input id="f-from" placeholder="ICN" maxLength={4} value={from} onChange={(e) => setFrom(e.target.value.toUpperCase())} required autoCapitalize="characters" className="text-center text-lg font-bold tracking-widest"/>
            </Field>
            <button type="button" onClick={swap} aria-label={translateUI("출발·도착 바꾸기")} className="press mb-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-fill text-ink-muted">
              <ArrowDownUp className="h-5 w-5 rotate-90"/>
            </button>
            <Field label={translateUI("도착 공항")} htmlFor="f-to" className="flex-1">
              <Input id="f-to" placeholder="NRT" maxLength={4} value={to} onChange={(e) => setTo(e.target.value.toUpperCase())} required autoCapitalize="characters" className="text-center text-lg font-bold tracking-widest"/>
            </Field>
          </div>
        </FormSection>

        <FormSection title={translateUI("시간")}>
          {translateUI(timeHint && (<p className="-mt-1 flex items-center gap-1.5 text-xs font-medium text-ink-muted">
              {translateUI(timeHint === "loading" && (<>
                  <Loader2 className="h-3.5 w-3.5 animate-spin"/>{translateUI("운항 시간표를 불러오는 중이에요…")}</>))}
              {translateUI(timeHint === "filled" && <span className="text-success">{translateUI("운항 시간표로 채웠어요. 한 번 확인해 주세요.")}</span>)}
              {translateUI(timeHint === "manual" && <span className="text-warning">{translateUI("탑승권에는 시간이 없어요. 출발·도착 시간을 확인해 주세요.")}</span>)}
            </p>))}
          <Field label={translateUI("출발")} htmlFor="f-dep">
            <Input id="f-dep" type="datetime-local" value={dep} onChange={(e) => {
            edited.current.add("dep");
            setDep(e.target.value);
        }} required/>
          </Field>
          <Field label={translateUI("도착")} htmlFor="f-arr">
            <Input id="f-arr" type="datetime-local" value={arr} min={dep} onChange={(e) => {
            edited.current.add("arr");
            setArr(e.target.value);
        }} required/>
          </Field>
        </FormSection>

        <FormSection title={translateUI("탑승권 정보")}>
          <Field label={translateUI("클래스")}>
            <Segmented value={cabin} onChange={setCabin} options={CABINS} size="sm"/>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={translateUI("좌석")} htmlFor="f-seat">
              <Input id="f-seat" placeholder="32A" value={seat} onChange={(e) => setSeat(e.target.value)} autoCapitalize="characters" autoComplete="off"/>
            </Field>
            <Field label={translateUI("예약번호")} htmlFor="f-pnr">
              <Input id="f-pnr" placeholder="ABC123" value={pnr} onChange={(e) => setPnr(e.target.value)} autoCapitalize="characters" autoComplete="off"/>
            </Field>
          </div>
          <Field label={translateUI("탑승객 영문 이름")} htmlFor="f-name" hint={translateUI("여권과 같은 표기 (성/이름)")}>
            <Input id="f-name" placeholder="HONG/GILDONG" value={name} onChange={(e) => setName(e.target.value)} autoCapitalize="characters" autoComplete="off"/>
          </Field>
          {translateUI(!barcode && !onScan && (<p className="flex items-center gap-1.5 text-xs text-ink-muted">
              <Barcode className="h-4 w-4"/>{translateUI("탑승권을 스캔하면 바코드도 함께 저장돼요.")}</p>))}
        </FormSection>
      </form>
    </BottomSheet>);
}
