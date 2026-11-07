"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { ChevronDown, Clock, ExternalLink, Globe, Phone, Star, Users } from "@/components/icons";
import { usePlaceDetails } from "@/hooks/use-place-details";
import { OPEN_STATE_META, stateNow } from "@/lib/opening-hours";
import { cn } from "@/lib/utils";

export function OpenStateBadge({ state, minutesLeft }: { state: keyof typeof OPEN_STATE_META; minutesLeft?: number }) {
  const meta = OPEN_STATE_META[state];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold", meta.className)}>
      {meta.label}
      {state === "closing_soon" && minutesLeft != null && ` · ${minutesLeft}분 남음`}
    </span>
  );
}

export function PlaceDetailsSection({ placeId }: { placeId: string | null }) {
  const [attempt, setAttempt] = useState(0);
  const details = usePlaceDetails(placeId, { attempt });
  const [showHours, setShowHours] = useState(false);
  if (!placeId) return null;
  if (!details) return <div className="h-20 animate-pulse rounded-2xl bg-surface" />;

  if (details.unavailable)
    return (
      <div role="alert" className="space-y-2 rounded-xl bg-fill p-4">
        <p className="text-sm">장소 상세를 불러오지 못했어요.</p>
        <button type="button" className="min-h-11 text-sm font-semibold text-primary" onClick={() => setAttempt((n) => n + 1)}>
          다시 시도
        </button>
      </div>
    );

  const closedForGood = details.businessStatus === "CLOSED_PERMANENTLY";
  const now = closedForGood ? { state: "closed" as const } : stateNow(details.periods, details.utcOffsetMinutes);

  return (
    <section className="flex flex-col gap-3">
      {details.photos.length > 0 && (
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
          {details.photos.map((src) => (
            <img key={src} src={src} alt="" className="h-28 w-40 shrink-0 rounded-xl object-cover" loading="lazy" />
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <OpenStateBadge {...now} />
        {closedForGood && <span className="text-xs font-bold text-danger">폐업</span>}
        {details.rating != null && (
          <span className="inline-flex items-center gap-1 text-sm font-semibold">
            <Star weight="fill" className="h-4 w-4 text-accent" />
            {details.rating.toFixed(1)}
            <span className="text-xs text-ink-muted">({details.userRatingCount?.toLocaleString() ?? 0})</span>
          </span>
        )}
      </div>

      {details.weekdayDescriptions.length > 0 && (
        <div className="rounded-2xl bg-surface/60">
          <button type="button" onClick={() => setShowHours((v) => !v)} className="flex min-h-touch w-full items-center gap-2 px-3 text-sm font-semibold">
            <Clock className="h-4 w-4 text-secondary" />
            영업시간
            <ChevronDown className={cn("ml-auto h-4 w-4 transition-transform", showHours && "rotate-180")} />
          </button>
          {showHours && (
            <ul className="px-3 pb-3 text-sm text-ink-muted">
              {details.weekdayDescriptions.map((d) => (
                <li key={d} className="py-0.5">
                  {d}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2 text-sm">
        {details.googleMapsURI && (
          <a
            href={details.googleMapsURI}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-1 rounded-full bg-surface px-3 font-semibold text-primary"
          >
            <Users className="h-4 w-4" />
            혼잡도 보기
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
        {details.websiteURI && (
          <a
            href={details.websiteURI}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-1 rounded-full bg-surface px-3 font-semibold text-primary"
          >
            <Globe className="h-4 w-4" />
            웹사이트
          </a>
        )}
        {details.phone && (
          <a href={`tel:${details.phone}`} className="inline-flex h-10 items-center gap-1 rounded-full bg-surface px-3 font-semibold text-primary">
            <Phone className="h-4 w-4" />
            전화
          </a>
        )}
      </div>
    </section>
  );
}
