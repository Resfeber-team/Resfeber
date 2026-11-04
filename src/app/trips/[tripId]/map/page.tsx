"use client";

import Link from "next/link";
import { Vote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MapsProvider, MissingMapsKey, TripMap, hasMapsKey } from "@/components/map/trip-map";
import { PlaceDetailsSection } from "@/components/map/place-details";
import { pollForMarkerUrl } from "@/components/polls/poll-links";
import { useTrip } from "@/components/trip/trip-provider";
import { LegToMarkerButton } from "@/components/transport/leg-to-marker";
import { WeatherBadge } from "@/components/weather/weather-widget";

export default function MapPage() {
  const { trip } = useTrip();
  if (!hasMapsKey) return <MissingMapsKey />;
  return (
    <MapsProvider>
      <TripMap
        extensions={{
          topRight: <WeatherBadge />,
          markerSheetChildren: (marker) => <PlaceDetailsSection placeId={marker.place_id} />,
          markerSheetActions: (marker) => (
            <>
              <LegToMarkerButton marker={marker} />
              <Button asChild variant="soft">
                <Link href={pollForMarkerUrl(trip.id, marker.id)}>
                  <Vote />
                  투표에 올리기
                </Link>
              </Button>
            </>
          ),
        }}
      />
    </MapsProvider>
  );
}
