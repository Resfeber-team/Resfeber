"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type LiveSubscription = { table: string; filter?: string };

/** 탭을 다시 열 때 깜빡임 없이 바로 보여주기 위한 메모리 캐시 */
const memory = new Map<string, unknown>();

function readCache<T>(key: string): T | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(`rf:${key}`);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

export function writeCache<T>(key: string, value: T) {
  memory.set(key, value);
  try {
    window.localStorage.setItem(`rf:${key}`, JSON.stringify(value));
  } catch {
    // 저장 공간 부족 등은 무시
  }
}

/**
 * Supabase 쿼리 결과를 가져오고, 관련 테이블 변경 시 자동으로 다시 불러온다.
 * 마지막 결과는 localStorage에 캐시해 오프라인에서도 조회할 수 있게 한다.
 */
export function useLiveQuery<T>(
  key: string | null,
  fetcher: () => Promise<T>,
  subscriptions: LiveSubscription[],
  initial: T
) {
  const [data, setData] = useState<T>(() => (key && memory.has(key) ? (memory.get(key) as T) : initial));
  const [loading, setLoading] = useState(() => !(key && memory.has(key)));
  const [error, setError] = useState<unknown>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const subsKey = JSON.stringify(subscriptions);

  const refresh = useCallback(async () => {
    if (!key) return;
    try {
      const result = await fetcherRef.current();
      setData(result);
      setError(null);
      writeCache(key, result);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [key]);

  useEffect(() => {
    if (!key) return;
    // 다른 탭에서 갱신된 값이 있을 수 있으므로 저장소 값을 우선한다
    const stored = readCache<T>(key);
    const cached = stored !== undefined ? stored : (memory.get(key) as T | undefined);
    if (cached !== undefined) {
      setData(cached);
      setLoading(false);
    }
    refresh();

    const supabase = createClient();
    const subs = JSON.parse(subsKey) as LiveSubscription[];
    const channel = supabase.channel(`live:${key}:${Math.random().toString(36).slice(2)}`);
    subs.forEach(({ table, filter }) => {
      channel.on("postgres_changes", { event: "*", schema: "public", table, ...(filter ? { filter } : {}) }, () => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(refresh, 120);
      });
    });
    channel.subscribe();

    const onOnline = () => refresh();
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("online", onOnline);
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
  }, [key, subsKey, refresh]);

  return { data, setData, loading, error, refresh };
}

export async function unwrap<T>(promise: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await promise;
  if (error) throw error;
  return (data ?? []) as T;
}
