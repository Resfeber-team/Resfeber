"use client";

import { MapsProvider, MissingMapsKey, TripMap, hasMapsKey } from "@/components/map/trip-map";
import { PlaceDetailsSection } from "@/components/map/place-details";
import { WeatherBadge } from "@/components/weather/weather-widget";

export default function MapPage() {
  if (!hasMapsKey) return <MissingMapsKey />;
  return (
    <MapsProvider>
      <TripMap
        extensions={{
          topRight: <WeatherBadge />,
          markerSheetChildren: (marker) => <PlaceDetailsSection placeId={marker.place_id} />,
        }}
      />
    </MapsProvider>
  );
}
