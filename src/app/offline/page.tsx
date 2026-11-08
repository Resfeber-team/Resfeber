import { translateServer as translateUI } from "@/lib/i18n/server";
import { WifiOff } from "@/components/icons";
export const metadata = { title: "오프라인" };
export default function OfflinePage() {
    return (<main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-8 text-center">
      <WifiOff className="h-10 w-10 text-secondary"/>
      <h1 className="text-xl font-bold">{translateUI("인터넷에 연결되어 있지 않아요")}</h1>
      <p className="text-sm text-ink-muted">{translateUI("미리 열어본 여행방은 오프라인에서도 볼 수 있어요. 설정 → 오프라인 데이터 저장을 이용해 보세요.")}</p>
    </main>);
}
