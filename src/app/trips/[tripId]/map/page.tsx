"use client";

import { useTrip } from "@/components/trip/trip-provider";

export default function MapPage() {
  const { trip } = useTrip();
  return <main className="flex h-dvh items-center justify-center">{trip.name}</main>;
}
