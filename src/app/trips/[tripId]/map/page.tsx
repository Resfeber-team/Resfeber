"use client";

import { SearchPlaceSheet } from "@/components/map/search-place-sheet";
import type { FoundPlace } from "@/components/map/place-search";
import type { AddPlacePreset } from "@/components/map/add-place-sheet";
import type { DirectionsTarget } from "@/components/map/directions-panel";
import { guessCategory } from "@/lib/place-category";
import { useState } from "react";
import Link from "next/link";
import { useMap } from "@vis.gl/react-google-maps";
import { Sparkles, Vote } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { MapsProvider, TripMap, hasMapsKey } from "@/components/map/trip-map";
import { MarkerListView } from "@/components/map/marker-list-view";
import { PhotoMarkersLayer } from "@/components/album/photo-markers-layer";
import { LocationOverlay, MeetingPinButton } from "@/components/location/location-layer";
import { MarkerPhotos } from "@/components/map/marker-photos";
import { NearbySheet } from "@/components/map/nearby-sheet";
import { PlaceDetailsSection } from "@/components/map/place-details";
import { pollForMarkerUrl } from "@/components/polls/poll-links";
import { useTrip } from "@/components/trip/trip-provider";
import { LegToMarkerButton } from "@/components/transport/leg-to-marker";
import { useOnline } from "@/hooks/use-online";
import { WeatherChip } from "@/components/weather/weather-chip";

type NearbyTarget = {
  center: { lat: number; lng: number };
  name?: string;
} | null;

function MapScreen() {
  const { trip } = useTrip();
  const map = useMap();
  const [directionTarget, setDirectionTarget] = useState<DirectionsTarget | null>(null);
  const [nearbyDetail, setNearbyDetail] = useState<FoundPlace | null>(null);
  const [addPreset, setAddPreset] = useState<AddPlacePreset | null>(null);
  const [nearby, setNearby] = useState<NearbyTarget>(null);
  const [photosVisible, setPhotosVisible] = useState(true);
  const [locationsVisible, setLocationsVisible] = useState(true);

  return (
    <>
      <TripMap
        directionTarget={directionTarget}
        onDirectionConsumed={() => setDirectionTarget(null)}
        addPreset={addPreset}
        onAddPresetConsumed={() => setAddPreset(null)}
        extensions={{
          topRight: <WeatherChip />,
          overlay: (
            <>
              {locationsVisible && <LocationOverlay />}
              {photosVisible && <PhotoMarkersLayer />}
            </>
          ),
          layers: [
            {
              key: "photos",
              label: "여행 사진",
              visible: photosVisible,
              onChange: setPhotosVisible,
            },
            {
              key: "locations",
              label: "멤버 위치 · 합류 핀",
              visible: locationsVisible,
              onChange: setLocationsVisible,
            },
          ],
          floating: (
            <>
              <MeetingPinButton />
              <button
                type="button"
                className="glass press flex h-12 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold shadow-float ring-1 ring-black/5"
                onClick={() => {
                  const c = map?.getCenter();
                  if (c) setNearby({ center: { lat: c.lat(), lng: c.lng() } });
                }}
              >
                <Sparkles className="h-[18px] w-[18px] text-accent" />
                근처 추천
              </button>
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
              <Button
                variant="soft"
                onClick={() =>
                  setNearby({
                    center: { lat: marker.lat, lng: marker.lng },
                    name: marker.name,
                  })
                }
              >
                <Sparkles />
                근처 추천
              </Button>
            </>
          ),
        }}
      />
      <NearbySheet
        onDetails={setNearbyDetail}
        open={Boolean(nearby)}
        onOpenChange={(o) => !o && setNearby(null)}
        center={nearby?.center ?? null}
        centerName={nearby?.name}
      />
      <SearchPlaceSheet
        place={nearbyDetail}
        onClose={() => setNearbyDetail(null)}
        onSave={(p) => {
          setNearbyDetail(null);
          setAddPreset({ name: p.name, address: p.address, lat: p.lat, lng: p.lng, placeId: p.id, category: guessCategory(p.types) });
        }}
        onDirections={(p) => {
          setNearbyDetail(null);
          setDirectionTarget({ name: p.name, lat: p.lat, lng: p.lng, placeId: p.id });
        }}
      />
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
