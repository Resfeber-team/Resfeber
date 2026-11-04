"use client";

import { MapsProvider, MissingMapsKey, TripMap, hasMapsKey } from "@/components/map/trip-map";

export default function MapPage() {
  if (!hasMapsKey) return <MissingMapsKey />;
  return (
    <MapsProvider>
      <TripMap />
    </MapsProvider>
  );
}
