import { redirect } from "next/navigation";

/** 여행 비서는 지도 화면의 모달로 열린다 (예전 링크 호환) */
export default function AssistantPage({ params }: { params: { tripId: string } }) {
  redirect(`/trips/${params.tripId}/map?assistant=1`);
}
