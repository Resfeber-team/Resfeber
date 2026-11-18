"use client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useTranslation } from "@/components/i18n/language-provider";
import { useTrip } from "@/components/trip/trip-provider";
import { Button } from "@/components/ui/button";
import { deleteRegion, downloadRegion, isRegionSaved, regionAt } from "@/lib/offline-map";

const mb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1048576))}MB`;

/** 지도 레이어 시트: 여행지 오프라인 지도 받기·삭제 */
export function OfflineMapPanel() {
  const t = useTranslation();
  const { trip } = useTrip();
  const region = regionAt(trip.dest_lat, trip.dest_lng);
  const [saved, setSaved] = useState<boolean | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!region) return;
    let alive = true;
    isRegionSaved(region).then((v) => alive && setSaved(v));
    return () => {
      alive = false;
      abort.current?.abort();
    };
  }, [region]);

  const download = async () => {
    if (!region) return;
    abort.current = new AbortController();
    setProgress(0);
    try {
      await downloadRegion(region, setProgress, abort.current.signal);
      setSaved(true);
      toast.success(t("오프라인 지도를 저장했어요."));
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") toast.error(t("오프라인 지도를 받지 못했어요."));
    } finally {
      setProgress(null);
    }
  };

  const remove = async () => {
    if (!region) return;
    await deleteRegion(region);
    setSaved(false);
  };

  return (
    <div className="mt-5 border-t border-border pt-4">
      <p className="text-sm font-semibold">{t("오프라인 지도")}</p>
      {!region ? (
        <p className="mt-1 text-xs text-ink-muted">{t("이 여행지는 아직 오프라인 지도를 지원하지 않아요.")}</p>
      ) : (
        <div className="mt-2 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm">
              {t(region.name)}
              {region.bytes > 0 && <span className="text-ink-muted"> · {mb(region.bytes)}</span>}
            </p>
            <p className="text-xs text-ink-muted">
              {progress != null
                ? t(`받는 중 ${Math.round(progress * 100)}%`)
                : saved
                  ? t("저장됨 · 인터넷이 없어도 지도를 볼 수 있어요")
                  : t("Wi-Fi에서 미리 받아 두세요")}
            </p>
          </div>
          {progress != null ? (
            <Button size="sm" variant="outline" onClick={() => abort.current?.abort()}>
              {t("취소")}
            </Button>
          ) : saved ? (
            <Button size="sm" variant="outline" onClick={remove}>
              {t("삭제")}
            </Button>
          ) : (
            <Button size="sm" onClick={download} disabled={saved === null}>
              {t("받기")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
