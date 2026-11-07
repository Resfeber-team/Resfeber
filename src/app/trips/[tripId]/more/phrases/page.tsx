"use client";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { PhraseHelper } from "@/components/assistant/feature-tools";
import { useTrip } from "@/components/trip/trip-provider";
export default function PhrasesPage() {
  const { trip } = useTrip();
  return (
    <TabPage>
      <PageHeader title="여행 회화" back={`/trips/${trip.id}/more`} />
      <PhraseHelper />
    </TabPage>
  );
}
