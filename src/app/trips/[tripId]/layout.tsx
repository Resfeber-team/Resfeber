import { notFound, redirect } from "next/navigation";
import { BottomNav } from "@/components/layout/bottom-nav";
import { LocationSharingProvider } from "@/components/location/location-provider";
import { NotificationScheduler } from "@/components/notifications/notification-scheduler";
import { OfflineBanner } from "@/components/offline/offline-banner";
import { TripProvider } from "@/components/trip/trip-provider";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Trip, TripMember } from "@/types/db";

export const dynamic = "force-dynamic";

export default async function TripLayout({ children, params }: { children: React.ReactNode; params: { tripId: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/trips/${params.tripId}/map`);

  const { data: trip } = await supabase.from("trips").select("*").eq("id", params.tripId).maybeSingle();
  if (!trip) notFound();

  const { data: memberRows } = await supabase.from("trip_members").select("*").eq("trip_id", params.tripId).order("joined_at");
  const members = (memberRows ?? []) as TripMember[];
  if (!members.some((m) => m.user_id === user.id)) redirect(`/join/${trip.invite_code}`);

  const { data: profiles } = await supabase
    .from("profiles")
    .select("*")
    .in(
      "id",
      members.map((m) => m.user_id)
    );
  const withProfiles = members.map((m) => ({ ...m, profile: (profiles as Profile[] | null)?.find((p) => p.id === m.user_id) ?? null }));
  const me: Profile = withProfiles.find((m) => m.user_id === user.id)?.profile ?? {
    id: user.id,
    display_name: user.user_metadata?.full_name ?? user.email?.split("@")[0] ?? "나",
    avatar_url: user.user_metadata?.avatar_url ?? null,
    email: user.email ?? null,
  };

  return (
    <TripProvider initialTrip={trip as Trip} me={me} initialMembers={withProfiles}>
      <LocationSharingProvider>
        <OfflineBanner />
        <NotificationScheduler />
        {children}
        <BottomNav tripId={params.tripId} />
      </LocationSharingProvider>
    </TripProvider>
  );
}
