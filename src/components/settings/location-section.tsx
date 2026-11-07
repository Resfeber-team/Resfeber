"use client";

import { MapPinned } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Switch } from "@/components/ui/switch";
import { useLocationSharing } from "@/components/location/location-provider";

export function LocationSection() {
  const { prefs, setPrefs, error, locations } = useLocationSharing();
  return (
    <Card className="flex flex-col gap-3">
      <label className="flex min-h-touch items-center gap-3">
        <MapPinned className="h-5 w-5 text-secondary" />
        <span className="flex-1">
          <span className="block font-semibold">실시간 위치 공유</span>
          <span className="block text-xs text-ink-muted">이 여행방 멤버에게만 보여요 · 지금 {locations.length}명 공유 중</span>
        </span>
        <Switch checked={prefs.enabled} onCheckedChange={(enabled) => setPrefs({ enabled })} aria-label="위치 공유" />
      </label>
      {prefs.enabled && (
        <div>
          <p className="mb-2 text-xs font-semibold text-ink-muted">업데이트 간격 (길수록 배터리 절약)</p>
          <div className="flex gap-2">
            {([10, 30, 60] as const).map((s) => (
              <Chip key={s} selected={prefs.intervalSec === s} onClick={() => setPrefs({ intervalSec: s })}>
                {s === 60 ? "1분" : `${s}초`}
              </Chip>
            ))}
          </div>
        </div>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
    </Card>
  );
}
