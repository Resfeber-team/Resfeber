"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { LanguageSection } from "@/components/settings/language-section";
import { useRouter } from "next/navigation";
import { LogOut, Trash2 } from "@/components/icons";
import { toast } from "sonner";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LocationSection } from "@/components/settings/location-section";
import { TipsSection } from "@/components/settings/tips-section";
import { MembersSection } from "@/components/settings/members-section";
import { NotificationSection } from "@/components/settings/notification-section";
import { OfflineSection } from "@/components/settings/offline-section";
import { PaymentSection } from "@/components/settings/payment-section";
import { TripForm } from "@/components/trip/trip-form";
import { useTrip } from "@/components/trip/trip-provider";
import { formatRange } from "@/lib/date";
import { createClient } from "@/lib/supabase/client";
export default function SettingsPage() {
    const translateUI = useTranslation();
    const router = useRouter();
    const { trip, isOwner } = useTrip();
    const deleteTrip = async () => {
        if (!window.confirm(translateUI(`'${trip.name}' 여행방을 삭제할까요? 모든 장소·일정·정산 기록이 사라져요.`)))
            return;
        const { error } = await createClient().from("trips").delete().eq("id", trip.id);
        if (error)
            return toast.error(translateUI("삭제하지 못했어요."));
        router.replace("/trips");
        router.refresh();
    };
    return (<TabPage>
      <PageHeader title={translateUI("설정")} back={`/trips/${trip.id}/more`}/>
      <div className="flex flex-col gap-4">
        <LanguageSection />
        <section>
          <h2 className="mb-2 text-sm font-bold text-ink-muted">{translateUI("여행방 정보")}</h2>
          {isOwner ? (<Card>
              <TripForm trip={trip}/>
            </Card>) : (<Card>
              <p className="font-bold">{trip.name}</p>
              <p className="text-sm text-ink-muted">
                {trip.destination ?? translateUI("여행지 미정")} · {translateUI(formatRange(trip.start_date, trip.end_date))} · {translateUI(trip.currency)}
              </p>
              <p className="mt-2 text-xs text-ink-muted">{translateUI("여행방 정보는 방장만 수정할 수 있어요.")}</p>
            </Card>)}
        </section>

        <section>
          <h2 className="mb-2 text-sm font-bold text-ink-muted">{translateUI("멤버 · 초대")}</h2>
          <MembersSection />
        </section>

        <section>
          <h2 className="mb-2 text-sm font-bold text-ink-muted">{translateUI("위치 공유")}</h2>
          <LocationSection />
        </section>

        <section>
          <h2 className="mb-2 text-sm font-bold text-ink-muted">{translateUI("여행 꿀팁")}</h2>
          <TipsSection />
        </section>

        <section>
          <h2 className="mb-2 text-sm font-bold text-ink-muted">{translateUI("알림")}</h2>
          <NotificationSection />
        </section>

        <section>
          <h2 className="mb-2 text-sm font-bold text-ink-muted">{translateUI("오프라인")}</h2>
          <OfflineSection />
        </section>

        <section>
          <h2 className="mb-2 text-sm font-bold text-ink-muted">{translateUI("정산")}</h2>
          <PaymentSection />
        </section>

        <section className="flex flex-col gap-2">
          <form action="/auth/signout" method="post">
            <Button variant="outline" className="w-full">
              <LogOut />{translateUI("로그아웃")}</Button>
          </form>
          {translateUI(isOwner && (<Button variant="ghost" className="text-danger" onClick={deleteTrip}>
              <Trash2 />{translateUI("여행방 삭제")}</Button>))}
        </section>
      </div>
    </TabPage>);
}
