"use client";

import { useState } from "react";
import Link from "next/link";
import { useMap } from "@vis.gl/react-google-maps";
import { Sparkles, Vote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MapsProvider, MissingMapsKey, TripMap, hasMapsKey } from "@/components/map/trip-map";
import { LocationOverlay, MeetingPinButton } from "@/components/location/location-layer";
import { MarkerPhotos } from "@/components/map/marker-photos";
import { NearbySheet } from "@/components/map/nearby-sheet";
import { PlaceDetailsSection } from "@/components/map/place-details";
import { pollForMarkerUrl } from "@/components/polls/poll-links";
import { useTrip } from "@/components/trip/trip-provider";
import { LegToMarkerButton } from "@/components/transport/leg-to-marker";
import { WeatherBadge } from "@/components/weather/weather-widget";

type NearbyTarget = { center: { lat: number; lng: number }; name?: string } | null;

function MapScreen() {
  const { trip } = useTrip();
  const map = useMap();
  const [nearby, setNearby] = useState<NearbyTarget>(null);

  return (
    <>
      <TripMap
        extensions={{
          topRight: <WeatherBadge />,
          overlay: <LocationOverlay />,
          floating: (
            <>
              <MeetingPinButton />
              <Button
                variant="outline"
                className="h-12 rounded-full bg-white px-4 shadow-lg"
                onClick={() => {
                  const c = map?.getCenter();
                  if (c) setNearby({ center: { lat: c.lat(), lng: c.lng() } });
                }}
              >
                <Sparkles className="text-accent" />
                근처 추천
              </Button>
            </>
          ),
          markerSheetChildren: (marker) => (
            <>
              <PlaceDetailsSection placeId={marker.place_id} />
              <MarkerPhotos markerId={marker.id} />
            </>
          ),
          markerSheetActions: (marker) => (
            <>
              <LegToMarkerButton marker={marker} />
              <Button asChild variant="soft">
                <Link href={pollForMarkerUrl(trip.id, marker.id)}>
                  <Vote />
                  투표에 올리기
                </Link>
              </Button>
              <Button variant="soft" onClick={() => setNearby({ center: { lat: marker.lat, lng: marker.lng }, name: marker.name })}>
                <Sparkles />
                근처 추천
              </Button>
            </>
          ),
        }}
      />
      <NearbySheet open={Boolean(nearby)} onOpenChange={(o) => !o && setNearby(null)} center={nearby?.center ?? null} centerName={nearby?.name} />
    </>
  );
}

export default function MapPage() {
  if (!hasMapsKey) return <MissingMapsKey />;
  return (
    <MapsProvider>
      <MapScreen />
    </MapsProvider>
  );
}
