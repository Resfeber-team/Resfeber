"use client";
import Link from "next/link";
import { toast } from "sonner";
import { useTranslation } from "@/components/i18n/language-provider";
import { useTrip } from "@/components/trip/trip-provider";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useTravelTips } from "@/hooks/use-travel-tips";

export function TipsSection() {
  const translateUI = useTranslation();
  const { trip } = useTrip();
  const { enabled, dismissed, setEnabled, reset } = useTravelTips();
  return (<Card>
      <label className="flex items-center justify-between gap-3">
        <span>
          <span className="block font-bold">{translateUI("꿀팁 카드 보기")}</span>
          <span className="mt-0.5 block text-xs text-ink-muted">{translateUI("처음 가는 여행지라면 일정·더보기 화면에 준비 팁을 띄워요.")}</span>
        </span>
        <Switch checked={enabled} onCheckedChange={setEnabled}/>
      </label>
      <div className="mt-3 flex gap-2 border-t border-border pt-3 text-sm font-semibold">
        <Link href={`/trips/${trip.id}/more/tips`} className="flex min-h-10 flex-1 items-center justify-center rounded-xl bg-fill">{translateUI("꿀팁 전체 보기")}</Link>
        <button type="button" disabled={!dismissed.length} className="min-h-10 flex-1 rounded-xl bg-fill disabled:opacity-40" onClick={() => { reset(); toast.success(translateUI("숨긴 꿀팁을 다시 보여 줄게요.")); }}>{translateUI("숨긴 꿀팁 다시 보기")}</button>
      </div>
    </Card>);
}
