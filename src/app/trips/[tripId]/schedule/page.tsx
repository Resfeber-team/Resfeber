"use client";

import { useRef, useState } from "react";
import { TabPage } from "@/components/layout/page-header";
import { AddPlaceSheet, type AddPlacePreset } from "@/components/map/add-place-sheet";
import { MapsProvider, hasMapsKey } from "@/components/map/trip-map";
import { ScheduleView, type ScheduleSlots } from "@/components/schedule/schedule-view";
import type { Marker } from "@/types/db";

function ScheduleWithMaps() {
  const [preset, setPreset] = useState<AddPlacePreset | null>(null);
  const [open, setOpen] = useState(false);
  const callback = useRef<((m: Marker) => void) | null>(null);

  const slots: ScheduleSlots = {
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

export default function SchedulePage() {
  return (
    <TabPage>
      {hasMapsKey ? (
        <MapsProvider>
          <ScheduleWithMaps />
        </MapsProvider>
      ) : (
        <ScheduleView />
      )}
    </TabPage>
  );
}
