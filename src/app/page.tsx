import { translateServer as translateUI } from "@/lib/i18n/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, MapPinned, Users, Wallet } from "@/components/icons";
import { BrandMark } from "@/components/brand";
import { LegalLinks } from "@/components/legal/legal-page";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
const FEATURES = [
    { icon: MapPinned, title: "함께 찍는 지도", desc: "친구가 추가한 장소가 바로 내 지도에" },
    { icon: CalendarDays, title: "날짜별 일정", desc: "항공편·숙소·식사까지 한 타임라인" },
    { icon: Wallet, title: "깔끔한 정산", desc: "최소 송금 횟수로 자동 계산" },
    { icon: Users, title: "초대 링크 하나로", desc: "링크만 보내면 바로 합류" },
];
export const dynamic = "force-dynamic";
export default async function Home() {
    if (isSupabaseConfigured) {
        const supabase = createClient();
        const { data: claimData } = await supabase.auth.getClaims();
        const user = claimData?.claims?.sub ? { id: claimData.claims.sub } : null;
        if (user)
            redirect("/trips");
    }
    return (<main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-safe">
      <section className="flex flex-1 flex-col justify-center gap-6 py-12">
        <BrandMark className="h-14 w-14"/>
        <div>
          <p className="text-sm font-semibold text-secondary">{translateUI("마실 가듯 가볍게, 함께 떠나는 여행")}</p>
          <h1 className="mt-1 text-4xl font-bold leading-tight text-primary">{translateUI("마실")}</h1>
          <p className="mt-2 text-lg text-ink-muted">{translateUI("친구와 함께 만드는 여행 지도")}</p>
        </div>
        <ul className="grid grid-cols-2 gap-3">
          {translateUI(FEATURES.map(({ icon: Icon, title, desc }) => (<li key={title} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-border/60">
              <Icon className="h-6 w-6 text-secondary"/>
              <p className="mt-2 text-sm font-bold">{translateUI(title)}</p>
              <p className="mt-0.5 text-xs text-ink-muted">{translateUI(desc)}</p>
            </li>)))}
        </ul>
      </section>
      <div className="pb-10 pb-safe">
        <Button asChild size="lg" className="w-full">
          <Link href="/login">{translateUI("시작하기")}</Link>
        </Button>
        <LegalLinks className="mt-4 text-center text-xs text-ink-muted"/>
      </div>
    </main>);
}
