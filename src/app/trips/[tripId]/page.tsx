import { redirect } from "next/navigation";

export default function TripIndex({ params }: { params: { tripId: string } }) {
  redirect(`/trips/${params.tripId}/map`);
}
