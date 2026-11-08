import { translateServer as translateUI } from "@/lib/i18n/server";
import { redirect } from "next/navigation";
import { CalendarDays, MapPin, Users } from "@/components/icons";
import { BrandMark } from "@/components/brand";
import { JoinTripButton } from "@/components/trip/join-trip-button";
import { formatRange } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
export const metadata = { title: "여행방 초대" };
export const dynamic = "force-dynamic";
type Preview = {
    id: string;
    name: string;
    destination: string | null;
    start_date: string;
    end_date: string;
    member_count: number;
};
export default async function JoinPage({ params }: {
    params: {
        code: string;
    };
}) {
    const code = decodeURIComponent(params.code).toUpperCase();
    const supabase = createClient();
    const { data: claimData } = await supabase.auth.getClaims();
    const user = claimData?.claims?.sub ? { id: claimData.claims.sub } : null;
    if (!user)
        redirect(`/login?next=${encodeURIComponent(`/join/${code}`)}`);
    const { data } = await supabase.rpc("preview_trip", { code });
    const trip = (data as Preview[] | null)?.[0];
    if (trip) {
        const { data: membership } = await supabase
            .from("trip_members")
            .select("user_id")
            .eq("trip_id", trip.id)
            .eq("user_id", user.id)
            .maybeSingle();
        if (membership)
            redirect(`/trips/${trip.id}/map`);
    }
    return (<main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-safe">
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <BrandMark className="h-14 w-14"/>
        {trip ? (<>
            <div>
              <p className="text-sm font-semibold text-secondary">{translateUI("여행방에 초대받았어요")}</p>
              <h1 className="mt-1 text-2xl font-bold">{trip.name}</h1>
            </div>
            <div className="w-full rounded-2xl bg-white p-4 text-left text-sm shadow-sm ring-1 ring-border/60">
              {trip.destination && (<p className="flex items-center gap-2 py-1">
                  <MapPin className="h-4 w-4 text-secondary"/>
                  {trip.destination}
                </p>)}
              <p className="flex items-center gap-2 py-1">
                <CalendarDays className="h-4 w-4 text-secondary"/>
                {translateUI(formatRange(trip.start_date, trip.end_date))}
              </p>
              <p className="flex items-center gap-2 py-1">
                <Users className="h-4 w-4 text-secondary"/>
                {translateUI(trip.member_count)}{translateUI("명 참여 중")}</p>
            </div>
          </>) : (<div>
            <h1 className="text-xl font-bold">{translateUI("초대 코드를 찾을 수 없어요")}</h1>
            <p className="mt-1 text-sm text-ink-muted">{translateUI("링크가 만료되었거나 잘못 입력된 코드예요.")}</p>
          </div>)}
      </div>
      <div className="pb-10 pb-safe">{translateUI(trip ? <JoinTripButton code={code}/> : null)}</div>
    </main>);
}
