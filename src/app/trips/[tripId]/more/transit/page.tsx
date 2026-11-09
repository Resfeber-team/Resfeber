"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, LocateFixed, TrainFront } from "@/components/icons";
import { useTranslation } from "@/components/i18n/language-provider";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { BusBoard, RailBoard } from "@/components/transit/live-transit-card";
import { useTrip } from "@/components/trip/trip-provider";
import { EmptyState, Skeleton } from "@/components/ui/card";
import type { LiveTransitResponse } from "@/app/api/transit/live/route";
import { cn } from "@/lib/utils";

type Origin = { key: string; label: string; lat: number; lng: number };

export default function TransitPage() {
  const t = useTranslation();
  const { trip, markers } = useTrip();
  const [me, setMe] = useState<Origin | null>(null);
  const [locating, setLocating] = useState(false);
  const [originKey, setOriginKey] = useState<string | null>(null);
  const [res, setRes] = useState<LiveTransitResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  // 숙소 → 일정 장소 순으로 기준 위치 후보
  const origins = useMemo<Origin[]>(() => {
    const list = markers
      .filter((m) => m.category === "hotel" || m.category === "subway" || m.category === "spot")
      .sort((a, b) => (a.category === "hotel" ? -1 : b.category === "hotel" ? 1 : 0))
      .slice(0, 8)
      .map((m) => ({ key: m.id, label: m.name, lat: m.lat, lng: m.lng }));
    return me ? [me, ...list] : list;
  }, [markers, me]);

  const locate = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setMe({ key: "me", label: t("내 위치"), lat: p.coords.latitude, lng: p.coords.longitude });
        setOriginKey("me");
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }, [t]);

  useEffect(() => {
    if (!originKey && origins.length > 0) setOriginKey(origins[0].key);
  }, [origins, originKey]);

  const origin = origins.find((o) => o.key === originKey) ?? null;

  const load = useCallback(async () => {
    if (!origin) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/transit/live?nearby=1&lat=${origin.lat}&lng=${origin.lng}`);
      if (!r.ok) throw new Error();
      setRes((await r.json()) as LiveTransitResponse);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [origin]);

  useEffect(() => {
    setRes(null);
    load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), 30_000);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <TabPage>
      <PageHeader title={t("실시간 대중교통")} back={`/trips/${trip.id}/more`} />
      <p className="mb-3 text-[13px] leading-relaxed text-ink-muted">{t("가까운 역의 운행 상태와 다음 열차·버스를 30초마다 갱신해요.")}</p>

      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
        <button
          type="button"
          onClick={locate}
          className={cn("flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold", originKey === "me" ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-border")}
        >
          {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
          {t("내 위치")}
        </button>
        {origins
          .filter((o) => o.key !== "me")
          .map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => setOriginKey(o.key)}
              className={cn("h-10 max-w-[180px] shrink-0 truncate rounded-full px-3.5 text-[13px] font-semibold", originKey === o.key ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-border")}
            >
              {o.label}
            </button>
          ))}
      </div>

      {!origin ? (
        <EmptyState icon={<TrainFront weight="duotone" />} title={t("기준 위치를 골라 주세요")} description={t("내 위치를 켜거나 지도에 저장한 장소를 선택하면 근처 역 정보를 보여드려요.")} />
      ) : !res && (loading || !failed) ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
        </div>
      ) : failed && !res ? (
        <EmptyState
          icon={<TrainFront weight="duotone" />}
          title={t("실시간 정보를 불러오지 못했어요.")}
          action={
            <button type="button" onClick={load} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-white">
              {t("다시 시도")}
            </button>
          }
        />
      ) : res && !res.configured ? (
        <EmptyState icon={<TrainFront weight="duotone" />} title={t("실시간 운행 정보가 아직 연결되지 않았어요")} description={t("관리자가 일본 공공교통 오픈데이터 키를 등록하면 바로 사용할 수 있어요.")} />
      ) : res && res.configured && !res.available ? (
        <EmptyState
          icon={<TrainFront weight="duotone" />}
          title={res.reason === "outside" ? t("일본 안의 위치에서만 볼 수 있어요") : t("이 근처에서 실시간 정보를 제공하는 역을 찾지 못했어요.")}
          description={t("도쿄 지하철·도에이 버스 등 오픈데이터를 제공하는 노선만 표시돼요.")}
        />
      ) : res && res.configured && res.available && "nearby" in res ? (
        <div className="flex flex-col gap-3">
          {res.nearby.rail.map((r) => (
            <section key={r.station.id} className="rounded-2xl bg-white p-3 shadow-card">
              <RailBoard data={r} loading={loading} onRefresh={load} />
            </section>
          ))}
          {res.nearby.bus && (
            <section className="rounded-2xl bg-white p-3 shadow-card">
              <BusBoard data={res.nearby.bus} loading={loading} onRefresh={load} />
            </section>
          )}
        </div>
      ) : null}
    </TabPage>
  );
}
