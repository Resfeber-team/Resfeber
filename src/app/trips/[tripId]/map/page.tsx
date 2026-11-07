"use client";

import { useState } from "react";
import Link from "next/link";
import { useMap } from "@vis.gl/react-google-maps";
import { Sparkles, Vote } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { MapsProvider, TripMap, hasMapsKey } from "@/components/map/trip-map";
import { MarkerListView } from "@/components/map/marker-list-view";
import { LocationOverlay, MeetingPinButton } from "@/components/location/location-layer";
import { MarkerPhotos } from "@/components/map/marker-photos";
import { NearbySheet } from "@/components/map/nearby-sheet";
import { PlaceDetailsSection } from "@/components/map/place-details";
import { pollForMarkerUrl } from "@/components/polls/poll-links";
import { useTrip } from "@/components/trip/trip-provider";
import { LegToMarkerButton } from "@/components/transport/leg-to-marker";
import { useOnline } from "@/hooks/use-online";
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
  const online = useOnline();
  if (!hasMapsKey) return <MarkerListView notice="Google Maps API 키가 설정되지 않아 장소 목록으로 보여드려요." />;
  if (!online) return <MarkerListView notice="오프라인 상태라 지도 대신 저장된 장소 목록을 보여드려요." />;
  return (
    <MapsProvider>
      <MapScreen />
    </MapsProvider>
  );
}
