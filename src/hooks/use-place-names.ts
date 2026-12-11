"use client";
import { useEffect } from "react";
import { useLanguage } from "@/components/i18n/language-provider";
import { registerPlaceNames } from "@/lib/i18n/translate";
import type { Marker } from "@/types/db";

const CACHE_KEY = (language: string) => `rf:place-names:${language}`;
const CACHE_DAYS = 30;
type Cache = Record<string, { n: string; t: number }>;

function readCache(language: string): Cache {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY(language)) ?? "{}") as Cache;
  } catch {
    return {};
  }
}

function writeCache(language: string, cache: Cache) {
  try {
    localStorage.setItem(CACHE_KEY(language), JSON.stringify(cache));
  } catch {
    // 저장 공간 부족은 무시
  }
}

/**
 * 앱 언어가 한국어가 아니면, 저장된 장소(한국어 이름)를 Google 장소 정보의 현지·영문 이름으로 보여 준다.
 * DB 의 이름은 바꾸지 않고 화면 번역 사전에만 더한다. 직접 입력한 장소(place_id 없음)는 그대로 둔다.
 */
export function usePlaceNames(markers: Marker[]) {
  const { language, bumpNames } = useLanguage();
  useEffect(() => {
    if (language === "ko") return;
    const places = markers.filter((m) => m.place_id && /[가-힣]/.test(m.name));
    if (!places.length) return;
    const cache = readCache(language);
    const now = Date.now();
    const fresh = (id: string) => cache[id] && now - cache[id].t < CACHE_DAYS * 864e5;
    const apply = () => {
      const entries: Record<string, string> = {};
      for (const m of places) if (cache[m.place_id!]) entries[m.name] = cache[m.place_id!].n;
      if (registerPlaceNames(language, entries)) bumpNames();
    };
    apply();
    const missing = Array.from(new Set(places.filter((m) => !fresh(m.place_id!)).map((m) => m.place_id!)));
    if (!missing.length || (typeof navigator !== "undefined" && !navigator.onLine)) return;
    const ctrl = new AbortController();
    (async () => {
      for (let i = 0; i < missing.length; i += 60) {
        const res = await fetch("/api/place-names", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: missing.slice(i, i + 60), language }),
          signal: ctrl.signal,
        });
        if (!res.ok) return;
        const { names } = (await res.json()) as { names?: Record<string, string> };
        for (const [id, n] of Object.entries(names ?? {})) cache[id] = { n, t: Date.now() };
      }
      writeCache(language, cache);
      apply();
    })().catch(() => undefined);
    return () => ctrl.abort();
  }, [language, markers, bumpNames]);
}
