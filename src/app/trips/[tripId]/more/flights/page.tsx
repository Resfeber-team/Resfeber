"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { ko } from "date-fns/locale";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Airplane, Barcode, Keyboard, Plus, QrCode, Scan, Ticket } from "@/components/icons";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge, ListGroup } from "@/components/ui/card";
import { UserAvatar } from "@/components/user-avatar";
import { FlightCard } from "@/components/flights/flight-card";
import { FlightFormSheet } from "@/components/flights/flight-form";
import { FlightStatusPanel, StatusPill, type FlightPatch } from "@/components/flights/flight-status";
import { FlightScanner, type ScanResult } from "@/components/flights/flight-scanner";
import { BoardingPassViewer } from "@/components/flights/boarding-pass-viewer";
import { warmBarcode } from "@/components/flights/barcode-view";
import { useTrip } from "@/components/trip/trip-provider";
import { writeCache } from "@/hooks/use-live-query";
import { tripQueries, useFlights } from "@/hooks/use-trip-data";
import { shareOrDownloadIcs, statusOf } from "@/lib/flight";
import { createClient } from "@/lib/supabase/client";
import type { Flight } from "@/types/db";

function EmptyHero({ onScan, onManual }: { onScan: () => void; onManual: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-[28px] bg-brand px-6 pb-6 pt-8 text-white shadow-float"
    >
      <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-sky/40 blur-3xl" />

      <div className="relative mx-auto mb-6 h-28 w-48">
        <motion.div
          className="absolute left-2 top-4 flex h-20 w-32 -rotate-6 flex-col justify-between rounded-2xl bg-white/20 p-3 ring-1 ring-white/30 backdrop-blur"
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        >
          <Ticket className="h-5 w-5" weight="fill" />
          <div className="h-1.5 w-16 rounded-full bg-white/50" />
        </motion.div>
        <motion.div
          className="absolute right-2 top-0 flex h-24 w-28 rotate-6 flex-col items-center justify-center gap-1 rounded-2xl bg-white p-3 text-ink shadow-float"
          animate={{ y: [0, 4, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        >
          <QrCode className="h-12 w-12 text-primary" weight="duotone" />
          <motion.span
            className="absolute inset-x-3 h-0.5 rounded-full bg-sky shadow-[0_0_10px_2px_rgba(56,189,248,0.6)]"
            animate={{ top: ["18%", "82%", "18%"] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          />
        </motion.div>
      </div>

      <div className="relative text-center">
        <h2 className="text-[22px] font-extrabold tracking-tight">탑승권을 스캔해 보세요</h2>
        <p className="mx-auto mt-2 max-w-[280px] text-sm leading-relaxed text-white/80">
          바코드 하나로 편명·좌석·예약번호가 채워지고, 공항에선 오프라인으로도 바로 꺼내 보여줄 수 있어요.
        </p>
      </div>
      <div className="relative mt-6 flex flex-col gap-2">
        <button type="button" onClick={onScan} className="press flex h-14 items-center justify-center gap-2 rounded-2xl bg-white text-base font-bold text-primary shadow-[0_10px_24px_-10px_rgba(15,18,34,0.45)]">
          <Scan className="h-5 w-5" weight="bold" />
          탑승권 스캔하기
        </button>
        <button type="button" onClick={onManual} className="press flex h-12 items-center justify-center gap-2 rounded-2xl bg-white/15 text-[15px] font-semibold ring-1 ring-white/25">
          <Keyboard className="h-5 w-5" />
          직접 입력
        </button>
      </div>
    </motion.div>
  );
}

export default function FlightsPage() {
  const { trip, me, memberById, memberName } = useTrip();
  const { data: flights, setData } = useFlights(trip.id);
  const cacheKey = tripQueries.flights(trip.id).key;
  /** 화면 상태를 바꾸면서 오프라인 캐시에도 같이 저장한다 (공항에서 새로고침해도 최신 탑승권·운항 상태가 보이도록) */
  const updateFlights = useCallback(
    (fn: (prev: Flight[]) => Flight[]) =>
      setData((prev) => {
        const next = fn(prev);
        writeCache(cacheKey, next);
        return next;
      }),
    [setData, cacheKey]
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Flight | null>(null);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanTarget, setScanTarget] = useState<Flight | null>(null);
  const [passFlight, setPassFlight] = useState<Flight | null>(null);

  const mine = useMemo(() => {
    const now = Date.now();
    const list = flights.filter((f) => f.user_id === me.id);
    // 다가오는 항공편 먼저, 지난 항공편은 뒤로
    return [...list.filter((f) => new Date(f.arrival_time).getTime() >= now), ...list.filter((f) => new Date(f.arrival_time).getTime() < now)];
  }, [flights, me.id]);
  const others = flights.filter((f) => f.user_id !== me.id);
  const sameAsMine = (f: Flight) => mine.some((m) => m.flight_number === f.flight_number && m.departure_time.slice(0, 10) === f.departure_time.slice(0, 10));

  // 오프라인 전체 화면을 위해 바코드 이미지를 미리 만들어 둔다
  useEffect(() => {
    mine.forEach((f) => warmBarcode(f.barcode_text, f.barcode_format));
  }, [mine]);

  // 전체 화면 탑승권은 최신 데이터로
  const passLive = passFlight ? (flights.find((f) => f.id === passFlight.id) ?? passFlight) : null;

  const refDate = useMemo(() => {
    const start = parseISO(trip.start_date);
    return Number.isNaN(start.getTime()) ? new Date() : start;
  }, [trip.start_date]);

  const openForm = (flight: Flight | null, result: ScanResult | null = null) => {
    setEditing(flight);
    setScan(result);
    setFormOpen(true);
  };

  const openScanner = (target: Flight | null) => {
    setFormOpen(false);
    setScanTarget(target);
    setScannerOpen(true);
  };

  const onScanned = (r: ScanResult) => {
    setScannerOpen(false);
    openForm(scanTarget, r);
  };

  const patchFlight = useCallback(
    (id: string, patch: FlightPatch) => updateFlights((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f))),
    [updateFlights]
  );

  const onSaved = (saved: Flight) => {
    updateFlights((prev) => {
      const exists = prev.some((f) => f.id === saved.id);
      const next = exists ? prev.map((f) => (f.id === saved.id ? saved : f)) : [...prev, saved];
      return next.sort((a, b) => a.departure_time.localeCompare(b.departure_time));
    });
  };

  const remove = async (f: Flight) => {
    if (!window.confirm(`${f.flight_number} 항공편을 삭제할까요?`)) return;
    updateFlights((prev) => prev.filter((x) => x.id !== f.id));
    const { error } = await createClient().from("flights").delete().eq("id", f.id);
    if (error) toast.error("삭제하지 못했어요.");
  };

  const addToCalendar = async (f: Flight) => {
    try {
      await shareOrDownloadIcs(f);
    } catch {
      toast.error("캘린더 파일을 만들지 못했어요.");
    }
  };

  return (
    <TabPage withAction={mine.length > 0}>
      <PageHeader
        title="항공편"
        large
        subtitle="탑승권 · 게이트 · 운항 상태를 한곳에서"
        back={`/trips/${trip.id}/more`}
        right={
          mine.length > 0 ? (
            <button type="button" onClick={() => openScanner(null)} aria-label="탑승권 스캔" className="press flex h-11 w-11 items-center justify-center rounded-full text-primary active:bg-primary/10">
              <Scan className="h-[22px] w-[22px]" weight="bold" />
            </button>
          ) : undefined
        }
      />

      <section className="mt-2">
        {mine.length === 0 ? (
          <EmptyHero onScan={() => openScanner(null)} onManual={() => openForm(null)} />
        ) : (
          <ul className="flex flex-col gap-5">
            {mine.map((f) => (
              <li key={f.id}>
                <FlightCard
                  flight={f}
                  footer={<FlightStatusPanel flight={f} tripId={trip.id} onPatch={(p) => patchFlight(f.id, p)} />}
                  onShowPass={() => setPassFlight(f)}
                  onScan={() => openScanner(f)}
                  onCalendar={() => addToCalendar(f)}
                  onEdit={() => openForm(f)}
                  onDelete={() => remove(f)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-9">
        <h2 className="mb-3 px-1 text-[13px] font-bold uppercase tracking-wide text-ink-subtle">친구들 항공편</h2>
        {others.length === 0 ? (
          <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-4 text-sm text-ink-muted shadow-card">
            <Airplane className="h-5 w-5 shrink-0 rotate-45 text-ink-subtle" />
            아직 친구들이 등록한 항공편이 없어요.
          </div>
        ) : (
          <ListGroup>
            {others.map((f) => {
              const member = memberById(f.user_id);
              const s = statusOf(f);
              return (
                <div key={f.id} className="flex min-h-[72px] items-center gap-3 px-4 py-3">
                  <UserAvatar id={f.user_id} name={member?.profile?.display_name} src={member?.profile?.avatar_url} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <span className="truncate">{memberName(f.user_id)}</span>
                      {sameAsMine(f) && <Badge className="shrink-0 bg-success/10 text-success">같은 편</Badge>}
                    </p>
                    <p className="tabular truncate text-[13px] text-ink-muted">
                      {f.flight_number} · {f.departure_airport} → {f.arrival_airport} · {format(new Date(f.departure_time), "M/d (EEE) HH:mm", { locale: ko })}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {s && <StatusPill status={s.status} delay={s.departure.delay} />}
                    {s?.departure.gate && <span className="tabular text-xs font-bold text-ink-muted">게이트 {s.departure.gate}</span>}
                  </div>
                </div>
              );
            })}
          </ListGroup>
        )}
      </section>

      {mine.length > 0 && (
        <div className="fixed inset-x-0 bottom-nav-offset z-20 mx-auto flex max-w-lg gap-2 px-4">
          <Button size="lg" variant="brand" className="flex-1 shadow-float" onClick={() => openScanner(null)}>
            <Barcode weight="bold" />
            탑승권 스캔
          </Button>
          <Button size="lg" variant="glass" className="px-5" onClick={() => openForm(null)} aria-label="직접 입력">
            <Plus />
            직접 입력
          </Button>
        </div>
      )}

      <FlightFormSheet open={formOpen} onOpenChange={setFormOpen} flight={editing} scan={scan} onScan={() => openScanner(editing)} onSaved={onSaved} />
      <FlightScanner
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onResult={onScanned}
        onManual={() => {
          setScannerOpen(false);
          openForm(scanTarget);
        }}
        refDate={refDate}
      />
      <BoardingPassViewer flight={passLive} onClose={() => setPassFlight(null)} />
    </TabPage>
  );
}
