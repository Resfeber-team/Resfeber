"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { WifiOff } from "@/components/icons";
import { useOnline } from "@/hooks/use-online";
export function OfflineBanner() {
    const translateUI = useTranslation();
    const online = useOnline();
    if (online)
        return null;
    return (<div className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-ink px-4 py-2 text-xs font-semibold text-white pt-safe" role="status">
      <WifiOff className="h-4 w-4"/>{translateUI("오프라인 · 저장된 정보만 볼 수 있어요. 연결되면 자동으로 새로고침돼요.")}</div>);
}
