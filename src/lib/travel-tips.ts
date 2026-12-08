// 처음 여행하는 사람을 위한 꿀팁. 문자열은 i18n 카탈로그(en/ja)에 함께 등록한다.
export type TravelTip = { id: string; title: string; body: string; group: "app" | "general" | "japan" };

export const TIP_GROUPS: Record<TravelTip["group"], string> = {
  app: "앱 200% 활용하기",
  general: "처음 떠나는 해외여행",
  japan: "일본 여행 꿀팁",
};

export const TRAVEL_TIPS: TravelTip[] = [
  { id: "app-save-place", group: "app", title: "가고 싶은 곳은 먼저 지도에 저장", body: "검색한 장소를 저장해 두면 일정에 끌어다 넣고, 오프라인에서도 위치를 확인할 수 있어요." },
  { id: "app-offline", group: "app", title: "출국 전에 오프라인 지도 받기", body: "설정 → 오프라인에서 여행지 지도를 받아 두면 로밍이 끊겨도 길을 찾을 수 있어요." },
  { id: "app-3d", group: "app", title: "지도를 3D로 돌려 보기", body: "지도 오른쪽 3D 버튼을 누르거나 두 손가락으로 돌리고 기울여 보세요. 건물을 보면 길 찾기가 쉬워져요." },
  { id: "app-assistant", group: "app", title: "막히면 여행 비서에게 물어보기", body: "저장한 장소와 일정을 바탕으로 동선 정리, 맛집 추천, 일정 변경을 도와줘요." },
  { id: "app-expense", group: "app", title: "쓴 돈은 바로 정산에 기록", body: "그때그때 적어 두면 여행이 끝난 뒤 누가 얼마를 보내야 하는지 자동으로 계산돼요." },
  { id: "general-passport", group: "general", title: "여권 사본은 사진으로 따로 보관", body: "여권 정보면을 찍어 두면 분실했을 때 재발급과 신고가 훨씬 빨라져요." },
  { id: "general-card", group: "general", title: "카드는 두 장, 현금은 조금", body: "해외 결제 수수료가 낮은 카드를 두 장 나눠 들고, 소액 현금도 꼭 챙기세요." },
  { id: "general-data", group: "general", title: "데이터는 eSIM이 가장 간편", body: "출국 전에 eSIM을 설치해 두면 도착하자마자 지도와 번역을 쓸 수 있어요." },
  { id: "general-insurance", group: "general", title: "여행자 보험은 출발 전에", body: "공항에서 들면 더 비싸요. 휴대품 손해와 의료비 보장이 있는지 확인하세요." },
  { id: "general-adapter", group: "general", title: "멀티 어댑터와 보조배터리", body: "콘센트 모양이 다른 나라가 많아요. 보조배터리는 반드시 기내 수하물로 넣어야 해요." },
  { id: "japan-ic", group: "japan", title: "교통카드는 모바일 Suica로", body: "아이폰 지갑에 Suica를 추가하면 지하철·버스·편의점을 한 번에 결제할 수 있어요." },
  { id: "japan-taxfree", group: "japan", title: "5,000엔 이상이면 면세 확인", body: "드럭스토어·백화점에서 여권을 보여 주면 소비세를 면제받을 수 있어요." },
  { id: "japan-cash", group: "japan", title: "작은 식당은 아직 현금만", body: "현금만 받는 곳이 꽤 있어요. 동전 지갑을 챙기면 잔돈 관리가 편해요." },
  { id: "japan-trash", group: "japan", title: "거리에 쓰레기통이 거의 없어요", body: "작은 봉투를 들고 다니다가 편의점이나 숙소에서 버리세요." },
  { id: "japan-tip", group: "japan", title: "팁 문화는 없어요", body: "식당과 택시 모두 팁을 주지 않아도 돼요. 계산은 대부분 카운터에서 해요." },
  { id: "japan-vjw", group: "japan", title: "Visit Japan Web 미리 등록", body: "입국 심사와 세관 신고 QR을 미리 만들어 두면 공항에서 줄을 훨씬 덜 서요." },
];

const JAPAN = /일본|도쿄|오사카|교토|후쿠오카|삿포로|오키나와|나고야|고베|나라|요코하마|홋카이도|japan|tokyo|osaka|kyoto|fukuoka|sapporo|okinawa|nagoya|日本|東京|大阪|京都/i;

export function isJapanTrip(trip: { destination: string | null; currency?: string | null }) {
  return trip.currency === "JPY" || JAPAN.test(trip.destination ?? "");
}

export function tipsForTrip(trip: { destination: string | null; currency?: string | null }) {
  const japan = isJapanTrip(trip);
  return TRAVEL_TIPS.filter((tip) => tip.group !== "japan" || japan);
}
