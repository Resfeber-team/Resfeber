"use client";

import { useEffect } from "react";
import { addDays, format } from "date-fns";
import type { WeatherResponse } from "@/app/api/weather/route";
import { useTrip } from "@/components/trip/trip-provider";
import { tripQueries } from "@/hooks/use-trip-data";
import { todayISO } from "@/lib/date";
import { loadNotifyPrefs, notificationsSupported, notifyOnce } from "@/lib/notify";

const CHECK_INTERVAL = 10 * 60 * 1000;

/** 앱이 열려 있는 동안 출발·체크인·날씨 알림을 확인한다 */
export function NotificationScheduler() {
  const { trip, me } = useTrip();

  useEffect(() => {
    if (!notificationsSupported()) return;

    const check = async () => {
      if (Notification.permission !== "granted" || !navigator.onLine) return;
      const prefs = loadNotifyPrefs();
      const now = Date.now();

      if (prefs.departure) {
        const flights = await tripQueries.flights(trip.id).fetch().catch(() => []);
        for (const f of flights.filter((x) => x.user_id === me.id)) {
          const left = new Date(f.departure_time).getTime() - now;
          const time = format(new Date(f.departure_time), "M/d HH:mm");
          if (left > 0 && left <= 3 * 3600_000) {
            await notifyOnce(`dep3h:${f.id}`, `✈️ ${f.flight_number} 곧 출발해요`, `${time} ${f.departure_airport} → ${f.arrival_airport}. 공항으로 출발할 시간이에요!`, `/trips/${trip.id}/more/flights`);
          } else if (left > 0 && left <= 24 * 3600_000) {
            await notifyOnce(`dep24h:${f.id}`, `✈️ 내일 ${f.flight_number} 출발`, `${time} 출발 예정이에요. 여권과 e-티켓을 챙겨 주세요.`, `/trips/${trip.id}/more/flights`);
          }
        }
      }

      if (prefs.checkin) {
        const items = await tripQueries.schedule(trip.id).fetch().catch(() => []);
        const today = todayISO();
        for (const it of items.filter((i) => i.type === "checkin" && i.date === today && i.time)) {
          const at = new Date(`${it.date}T${it.time!.slice(0, 5)}:00`).getTime();
          if (at - now > 0 && at - now <= 2 * 3600_000) {
            await notifyOnce(`checkin:${it.id}`, "🏨 곧 숙소 체크인", `${it.time!.slice(0, 5)} ${it.title ?? "숙소"} 체크인 예정이에요.`, `/trips/${trip.id}/schedule`);
          }
        }
      }

      if (prefs.weather && trip.dest_lat != null && trip.dest_lng != null) {
        const today = todayISO();
        const tomorrow = format(addDays(new Date(), 1), "yyyy-MM-dd");
        if (tomorrow < trip.start_date || today > trip.end_date) return;
        const res = await fetch(`/api/weather?lat=${trip.dest_lat}&lng=${trip.dest_lng}`).catch(() => null);
        const data = (await res?.json().catch(() => null)) as WeatherResponse | null;
        const day = data?.daily.find((d) => d.date === tomorrow);
        if (day?.precip) {
          await notifyOnce(`rain:${trip.id}:${tomorrow}`, "☔ 내일 비 소식", `${trip.destination ?? "여행지"}에 비/눈 예보(강수 ${day.pop}%)가 있어요. 우산 챙기세요!`, `/trips/${trip.id}/schedule`);
        }
      }
    };

    check();
    const t = setInterval(check, CHECK_INTERVAL);
    return () => clearInterval(t);
  }, [trip.id, trip.dest_lat, trip.dest_lng, trip.destination, trip.start_date, trip.end_date, me.id]);

  return null;
}
