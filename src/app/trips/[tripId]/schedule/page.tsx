"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TabPage } from "@/components/layout/page-header";
import { AddPlaceSheet, type AddPlacePreset } from "@/components/map/add-place-sheet";
import { MapsProvider, hasMapsKey } from "@/components/map/trip-map";
import { ScheduleView, type ScheduleSlots } from "@/components/schedule/schedule-view";
import { pollForMealUrl } from "@/components/polls/poll-links";
import { useTrip } from "@/components/trip/trip-provider";
import { OpenStatusBadge } from "@/components/schedule/open-status-badge";
import { TransportSummaryCard } from "@/components/transport/transport-summary";
import { DayWeatherMini, ItemWeatherHint, ScheduleWeather } from "@/components/weather/day-weather";
import type { Marker } from "@/types/db";

function useBaseSlots(): ScheduleSlots {
  const router = useRouter();
  const { trip } = useTrip();
  return {
    header: (date) => <ScheduleWeather date={date} />,
    dayExtra: (date) => <DayWeatherMini date={date} />,
    itemAside: (item, date) => <ItemWeatherHint item={item} date={date} />,
    footer: (date, items) => <TransportSummaryCard date={date} items={items} />,
    createPoll: (item) => router.push(pollForMealUrl(trip.id, item)),
  };
}

function ScheduleWithMaps() {
  const baseSlots = useBaseSlots();
  const [preset, setPreset] = useState<AddPlacePreset | null>(null);
  const [open, setOpen] = useState(false);
  const callback = useRef<((m: Marker) => void) | null>(null);

  const slots: ScheduleSlots = {
    ...baseSlots,
    itemBadge: (item, marker, date) => <OpenStatusBadge item={item} marker={marker} date={date} />,
    addPlace: ({ category, date, onCreated }) => {
      callback.current = onCreated;
      setPreset({ category, dateTag: date });
      setOpen(true);
    },
  };

  return (
    <>
      <ScheduleView slots={slots} />
      <AddPlaceSheet open={open} onOpenChange={setOpen} preset={preset} onCreated={(m) => callback.current?.(m)} />
    </>
  );
}

function ScheduleWithoutMaps() {
  return <ScheduleView slots={useBaseSlots()} />;
}

export default function SchedulePage() {
  return (
    <TabPage>
      {hasMapsKey ? (
        <MapsProvider>
          <ScheduleWithMaps />
        </MapsProvider>
      ) : (
        <ScheduleWithoutMaps />
      )}
    </TabPage>
  );
}
