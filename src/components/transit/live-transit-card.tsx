"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bus, Loader2, RefreshCw, TrainFront, Warning } from "@/components/icons";
import { useTranslation } from "@/components/i18n/language-provider";
import type { LiveTransitResponse } from "@/app/api/transit/live/route";
import type { LiveBus, LiveRail } from "@/lib/server/odpt";
import { cn } from "@/lib/utils";

type Props = {
  lat: number;
  lng: number;
  mode?: "rail" | "bus";
  /** 노선 약칭·이름 힌트 (Google 경로의 노선명) */
  line?: string | null;
  className?: string;
  /** 키가 없거나 일본 밖이면 아무것도 그리지 않음 */
  hideWhenUnavailable?: boolean;
};

const REFRESH_MS = 30_000;

/** 승차역/정류장의 실시간 운행 상태와 다음 출발 */
export function LiveTransitCard({ lat, lng, mode = "rail", line, className, hideWhenUnavailable = true }: Props) {
  const t = useTranslation();
  const [res, setRes] = useState<LiveTransitResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const visible = useRef(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ lat: String(lat), lng: String(lng), mode });
      if (line) qs.set("line", line);
      const r = await fetch(`/api/transit/live?${qs.toString()}`);
      if (!r.ok) throw new Error();
      setRes((await r.json()) as LiveTransitResponse);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [lat, lng, mode, line]);

  // 화면에 보일 때만 30초마다 갱신
  useEffect(() => {
    const el = root.current;
    const io = el
      ? new IntersectionObserver(([e]) => {
          visible.current = e.isIntersecting;
        })
      : null;
    if (el) io?.observe(el);
    load();
    const timer = setInterval(() => {
      if (visible.current && document.visibilityState === "visible") load();
    }, REFRESH_MS);
    return () => {
      clearInterval(timer);
      io?.disconnect();
    };
  }, [load]);

  const unavailable = res && (!res.configured || !res.available);
  if (hideWhenUnavailable && (unavailable || (failed && !res))) return <div ref={root} />;

  return (
    <div ref={root} className={cn("rounded-2xl border border-border/70 bg-white p-3", className)} aria-live="polite">
      {!res && loading ? (
        <div className="flex items-center gap-2 text-[13px] text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("실시간 운행 정보를 불러오는 중")}
        </div>
      ) : res && res.configured && res.available && "data" in res ? (
        res.data.kind === "rail" ? (
          <RailBoard data={res.data} loading={loading} onRefresh={load} />
        ) : (
          <BusBoard data={res.data} loading={loading} onRefresh={load} />
        )
      ) : res && !res.configured ? (
        <p className="text-[12px] text-ink-muted">{t("실시간 운행 정보는 설정 후 볼 수 있어요.")}</p>
      ) : res && res.configured && !res.available && res.reason === "not_found" ? (
        <p className="text-[12px] text-ink-muted">{t("이 근처에서 실시간 정보를 제공하는 역을 찾지 못했어요.")}</p>
      ) : (
        <div className="flex items-center justify-between gap-2 text-[12px] text-ink-muted">
          {t("실시간 정보를 불러오지 못했어요.")}
          <button type="button" onClick={load} className="min-h-11 px-2 font-semibold text-primary">
            {t("다시 시도")}
          </button>
        </div>
      )}
    </div>
  );
}

export function RailBoard({ data, loading, onRefresh }: { data: LiveRail; loading: boolean; onRefresh: () => void }) {
  const t = useTranslation();
  return (
    <>
      <div className="flex items-center gap-2">
        <span className="flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 text-[11px] font-extrabold text-white" style={{ backgroundColor: data.railway.color ?? "#4F46E5" }}>
          {data.railway.code ?? <TrainFront weight="fill" className="h-3.5 w-3.5" />}
        </span>
        <p className="min-w-0 flex-1 truncate text-[13px] font-bold">
          {data.railway.title} · {data.station.title}
        </p>
        <StatusPill normal={data.status.normal} />
        <RefreshButton loading={loading} onClick={onRefresh} />
      </div>
      {data.status.normal === false && data.status.text && (
        <p className="mt-2 flex gap-1.5 rounded-xl bg-warning/10 px-2.5 py-2 text-[12px] leading-relaxed text-ink">
          <Warning weight="fill" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
          <span>{data.status.text}</span>
        </p>
      )}
      <DepartureList departures={data.departures} />
      {data.approaching > 0 && <p className="mt-1.5 text-[11px] font-semibold text-primary">{t("곧 도착하는 열차 {0}대").replace("{0}", String(data.approaching))}</p>}
    </>
  );
}

export function BusBoard({ data, loading, onRefresh }: { data: LiveBus; loading: boolean; onRefresh: () => void }) {
  const t = useTranslation();
  return (
    <>
      <div className="flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-success text-white">
          <Bus weight="fill" className="h-3.5 w-3.5" />
        </span>
        <p className="min-w-0 flex-1 truncate text-[13px] font-bold">{data.stop.title}</p>
        <RefreshButton loading={loading} onClick={onRefresh} />
      </div>
      <DepartureList departures={data.departures} />
      {data.approaching.length > 0 && <p className="mt-1.5 text-[11px] font-semibold text-primary">{t("이 정류장으로 오는 버스 {0}대").replace("{0}", String(data.approaching.length))}</p>}
    </>
  );
}

function StatusPill({ normal }: { normal: boolean | null }) {
  const t = useTranslation();
  if (normal === null) return null;
  return (
    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold", normal ? "bg-success/10 text-success" : "bg-warning/15 text-warning")}>
      {normal ? t("정상 운행") : t("운행 정보 있음")}
    </span>
  );
}

function RefreshButton({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  const t = useTranslation();
  return (
    <button type="button" aria-label={t("새로고침")} onClick={onClick} className="-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-subtle active:bg-fill">
      <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
    </button>
  );
}

function DepartureList({ departures }: { departures: { time: string; minutes: number; destination: string | null; trainType: string | null; delayMin: number }[] }) {
  const t = useTranslation();
  if (departures.length === 0) return <p className="mt-2 text-[12px] text-ink-muted">{t("오늘 남은 출발 정보가 없어요.")}</p>;
  return (
    <ul className="mt-2 divide-y divide-border/60">
      {departures.map((d, i) => (
        <li key={`${d.time}-${i}`} className="flex items-center gap-2 py-1.5 text-[13px]">
          <span className="w-12 font-bold tabular">{d.time}</span>
          <span className="min-w-0 flex-1 truncate text-ink-muted">
            {d.destination ? t("{0} 행").replace("{0}", d.destination) : "—"}
            {d.trainType && d.trainType !== "Local" && <span className="ml-1 text-[11px] font-semibold text-primary">{d.trainType}</span>}
          </span>
          {d.delayMin > 0 && <span className="text-[11px] font-bold text-warning">{t("{0}분 지연").replace("{0}", String(d.delayMin))}</span>}
          <span className="w-14 text-right text-[12px] font-semibold tabular">{d.minutes <= 0 ? t("곧 출발") : t("{0}분 후").replace("{0}", String(d.minutes))}</span>
        </li>
      ))}
    </ul>
  );
}
