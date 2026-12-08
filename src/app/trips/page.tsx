import { translateServer as translateUI } from "@/lib/i18n/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut, Plus, Plane } from "@/components/icons";
import { BrandMark } from "@/components/brand";
import { JoinByCode } from "@/components/trip/join-by-code";
import { TripCard } from "@/components/trip/trip-card";
import { TripWeatherBadge } from "@/components/weather/trip-weather-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/card";
import { UserAvatar } from "@/components/user-avatar";
import { tripStatus } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import type { Trip } from "@/types/db";
import { BRAND } from "@/lib/brand";
export const metadata = { title: "내 여행" };
export const dynamic = "force-dynamic";
export default async function TripsPage() {
    const supabase = createClient();
    const { data: claimData } = await supabase.auth.getClaims();
    const user = claimData?.claims?.sub ? { id: claimData.claims.sub } : null;
    if (!user)
        redirect("/login");
    const [{ data: profile }, { data: rows }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("trips").select("*, trip_members(count)").order("start_date", { ascending: true }),
    ]);
    const trips = ((rows ?? []) as (Trip & {
        trip_members: {
            count: number;
        }[];
    })[]).map((t) => ({
        trip: t as Trip,
        count: t.trip_members?.[0]?.count ?? 1,
    }));
    const active = trips.filter(({ trip }) => tripStatus(trip.start_date, trip.end_date) !== "past");
    const past = trips.filter(({ trip }) => tripStatus(trip.start_date, trip.end_date) === "past").reverse();
    return (<main className="mx-auto min-h-dvh max-w-lg px-4 pb-36 pt-safe">
      <header className="flex items-center justify-between py-4">
        <div className="flex items-center gap-2">
          <BrandMark className="h-9 w-9"/>
          <span className="text-xl font-extrabold tracking-tight">{BRAND}</span>
        </div>
        <div className="flex items-center gap-1">
          <UserAvatar id={user.id} name={profile?.display_name} src={profile?.avatar_url} size={36}/>
          <form action="/auth/signout" method="post">
            <Button variant="ghost" size="icon" aria-label={translateUI("로그아웃")}>
              <LogOut />
            </Button>
          </form>
        </div>
      </header>

      <section className="mt-2">
        <h1 className="text-[28px] font-extrabold leading-[1.25] tracking-tight">
          {translateUI(profile?.display_name ? `${profile.display_name}님,` : "안녕하세요,")}
          <br />
          <span className="bg-brand bg-clip-text text-transparent">{translateUI("어디로 떠나볼까요?")}</span>
        </h1>
      </section>

      <section className="mt-6">
        <JoinByCode />
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-[13px] font-bold uppercase tracking-wide text-ink-subtle">{translateUI("예정된 여행")}</h2>
        {translateUI(active.length === 0 ? (<div className="rounded-3xl bg-white shadow-card">
            <EmptyState icon={<Plane className="h-8 w-8"/>} title={translateUI("아직 여행방이 없어요")} description={translateUI("새 여행방을 만들고 친구를 초대해 보세요.")}/>
          </div>) : (<ul className="flex flex-col gap-4">
            {translateUI(active.map(({ trip, count }) => (<li key={trip.id}>
                <TripCard trip={trip} memberCount={count} extra={trip.dest_lat != null && trip.dest_lng != null ? <TripWeatherBadge lat={trip.dest_lat} lng={trip.dest_lng}/> : undefined}/>
              </li>)))}
          </ul>))}
      </section>

      {translateUI(past.length > 0 && (<section className="mt-8">
          <h2 className="mb-3 text-[13px] font-bold uppercase tracking-wide text-ink-subtle">{translateUI("지난 여행")}</h2>
          <ul className="flex flex-col gap-4">
            {translateUI(past.map(({ trip, count }) => (<li key={trip.id}>
                <TripCard trip={trip} memberCount={count}/>
              </li>)))}
          </ul>
        </section>))}

      <div className="fixed inset-x-0 bottom-0 mx-auto max-w-lg bg-gradient-to-t from-background via-background/90 to-transparent px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6">
        <Button asChild size="lg" variant="brand" className="w-full">
          <Link href="/trips/new">
            <Plus />{translateUI("새 여행방 만들기")}</Link>
        </Button>
      </div>
    </main>);
}
