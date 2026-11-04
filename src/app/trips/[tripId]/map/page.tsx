"use client";

import { MapsProvider, MissingMapsKey, TripMap, hasMapsKey } from "@/components/map/trip-map";
import { WeatherBadge } from "@/components/weather/weather-widget";

export default function MapPage() {
  if (!hasMapsKey) return <MissingMapsKey />;
  return (
    <MapsProvider>
      <TripMap extensions={{ topRight: <WeatherBadge /> }} />
    </MapsProvider>
  );
}
