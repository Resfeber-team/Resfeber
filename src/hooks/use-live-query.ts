"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

export type LiveSubscription = { table: string; filter?: string };

/**
 * 키별로 하나의 저장소를 공유한다.
 * - 같은 키를 쓰는 화면이 여러 개여도 조회·실시간 구독은 한 번
 * - 탭을 다시 열면 메모리 값을 즉시 보여주고, 오래됐을 때만 다시 조회
 * - 마지막 값은 localStorage에 저장해 오프라인에서도 볼 수 있게 한다
 */
type Entry = {
  data: unknown;
  hasData: boolean;
  loading: boolean;
  error: unknown;
  fetchedAt: number;
  listeners: Set<() => void>;
  refs: number;
  channel: RealtimeChannel | null;
  timer: ReturnType<typeof setTimeout> | null;
  releaseTimer: ReturnType<typeof setTimeout> | null;
  inflight: Promise<void> | null;
  revision: number;
  dirty: boolean;
  fetcher: () => Promise<unknown>;
  snapshot: { data: unknown; loading: boolean; error: unknown };
};

const store = new Map<string, Entry>();
const FRESH_MS = 20_000;

function readCache<T>(key: string): T | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(`rf:${key}`);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

const pendingWrites=new Map<string,unknown>();
let persistTimer:ReturnType<typeof setTimeout>|null=null;
function flushCacheWrites(){if(persistTimer)clearTimeout(persistTimer);persistTimer=null;pendingWrites.forEach((value,key)=>{try{window.localStorage.setItem(`rf:${key}`,JSON.stringify(value));}catch{}});pendingWrites.clear();}
function persistCache(key:string,value:unknown){if(typeof window==="undefined")return;pendingWrites.set(key,value);if(!persistTimer)persistTimer=setTimeout(flushCacheWrites,200);}

export function writeCache<T>(key: string, value: T) {
  const e = store.get(key);
  if (e) {
    e.revision += 1;
    if (e.inflight) e.dirty = true;
    setEntry(e, { data: value, hasData: true });
  }
  persistCache(key,value);
}

function setEntry(e: Entry, patch: Partial<Pick<Entry, "data" | "hasData" | "loading" | "error" | "fetchedAt">>) {
  Object.assign(e, patch);
  e.snapshot = { data: e.data, loading: e.loading, error: e.error };
  e.listeners.forEach((l) => l());
}

function getEntry(key: string, fetcher: () => Promise<unknown>, initial: unknown): Entry {
  let e = store.get(key);
  if (!e) {
    const cached = readCache(key);
    e = {
      data: cached !== undefined ? cached : initial,
      hasData: cached !== undefined,
      loading: cached === undefined,
      error: null,
      fetchedAt: 0,
      listeners: new Set(),
      refs: 0,
      channel: null,
      timer: null,
      releaseTimer: null,
      inflight: null,
      revision: 0,
      dirty: false,
      fetcher,
      snapshot: { data: undefined, loading: true, error: null },
    };
    e.snapshot = { data: e.data, loading: e.loading, error: e.error };
    store.set(key, e);
    if(store.size>100){for(const [oldKey,old]of Array.from(store)){if(store.size<=100)break;if(old.refs===0&&old.listeners.size===0&&!old.inflight&&oldKey!==key){if(old.releaseTimer)clearTimeout(old.releaseTimer);if(old.timer)clearTimeout(old.timer);if(old.channel)void createClient().removeChannel(old.channel);store.delete(oldKey);}}}
  }
  e.fetcher = fetcher;
  return e;
}

function refresh(key: string) {
  const e = store.get(key);
  if (!e || e.refs === 0) return Promise.resolve();
  if (e.inflight) {
    e.dirty = true;
    return e.inflight;
  }
  const revision = e.revision;
  e.inflight = e
    .fetcher()
    .then((result) => {
      if (e.revision !== revision) return;
      setEntry(e, {
        data: result,
        hasData: true,
        error: null,
        loading: false,
        fetchedAt: Date.now(),
      });
      persistCache(key,result);
    })
    .catch((err) => setEntry(e, { error: err, loading: false }))
    .finally(() => {
      e.inflight = null;
      if (e.dirty) {
        e.dirty = false;
        if (e.refs > 0) void refresh(key);
      }
    });
  return e.inflight;
}

function attach(key: string, subs: LiveSubscription[]) {
  const e = store.get(key)!;
  if (e.releaseTimer) {
    clearTimeout(e.releaseTimer);
    e.releaseTimer = null;
  }
  e.refs += 1;
  if (e.channel || subs.length === 0) return;
  const supabase = createClient();
  const channel = supabase.channel(`live:${key}:${Math.random().toString(36).slice(2)}`);
  subs.forEach(({ table, filter }) => {
    channel.on("postgres_changes", { event: "*", schema: "public", table, ...(filter ? { filter } : {}) }, () => {
      if (e.timer) clearTimeout(e.timer);
      e.timer = setTimeout(() => refresh(key), 150);
    });
  });
  channel.subscribe();
  e.channel = channel;
}

function detach(key: string) {
  const e = store.get(key);
  if (!e) return;
  e.refs = Math.max(0, e.refs - 1);
  if (e.refs > 0) return;
  // 탭 전환처럼 곧 다시 쓰일 수 있으니 잠시 유지한 뒤 구독 해제
  e.releaseTimer = setTimeout(() => {
    if (e.refs > 0) return;
    if (e.timer) {
      clearTimeout(e.timer);
      e.timer = null;
    }
    if (!e.channel) return;
    createClient().removeChannel(e.channel);
    e.channel = null;
    e.fetchedAt = 0; // 구독이 끊긴 동안의 변경은 다음 마운트 때 다시 조회
  }, 5_000);
}

if (typeof window !== "undefined") {
  const refreshActive = () => store.forEach((e, key) => e.refs > 0 && Date.now()-e.fetchedAt>FRESH_MS && refresh(key));
  window.addEventListener("pagehide",flushCacheWrites);
  window.addEventListener("online", refreshActive);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refreshActive();
  });
}

/**
 * Supabase 쿼리 결과를 가져오고, 관련 테이블 변경 시 자동으로 다시 불러온다.
 */
export function useLiveQuery<T>(key: string | null, fetcher: () => Promise<T>, subscriptions: LiveSubscription[], initial: T) {
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const initialRef = useRef(initial);
  const subsKey = JSON.stringify(subscriptions);

  const subscribe = useCallback(
    (cb: () => void) => {
      if (!key) return () => {};
      const e = getEntry(key, () => fetcherRef.current(), initialRef.current);
      e.listeners.add(cb);
      return () => e.listeners.delete(cb);
    },
    [key],
  );
  const getSnapshot = useCallback(() => {
    if (!key) return EMPTY;
    return getEntry(key, () => fetcherRef.current(), initialRef.current).snapshot;
  }, [key]);
  const serverSnap = useRef({
    data: initial as unknown,
    loading: true,
    error: null as unknown,
  });
  const getServerSnapshot = useCallback(() => serverSnap.current, []);
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot) as { data: T; loading: boolean; error: unknown };

  useEffect(() => {
    if (!key) return;
    const e = getEntry(key, () => fetcherRef.current(), initialRef.current);
    attach(key, JSON.parse(subsKey) as LiveSubscription[]);
    if (!e.fetchedAt || Date.now() - e.fetchedAt > FRESH_MS) refresh(key);
    return () => detach(key);
  }, [key, subsKey]);

  const setData = useCallback(
    (next: T | ((prev: T) => T)) => {
      if (!key) return;
      const e = store.get(key);
      if (!e) return;
      const value = typeof next === "function" ? (next as (prev: T) => T)(e.data as T) : next;
      writeCache(key, value);
    },
    [key],
  ) as React.Dispatch<React.SetStateAction<T>>;

  const doRefresh = useCallback(() => (key ? refresh(key) : Promise.resolve()), [key]);

  return {
    data: (key ? snap.data : initial) as T,
    setData,
    loading: key ? snap.loading : false,
    error: key ? snap.error : null,
    refresh: doRefresh,
  };
}

const EMPTY = { data: undefined, loading: false, error: null };

export async function unwrap<T>(promise: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await promise;
  if (error) throw error;
  return (data ?? []) as T;
}

/**
 * 서버가 방금 조회해 넘겨준 값을 저장소에 넣는다.
 * 첫 화면에서 같은 데이터를 브라우저가 다시 조회하지 않고, 지도·일정이 데이터 로딩을 기다리지 않게 한다.
 */
export function seedLiveQuery<T>(key: string, data: T) {
  if (typeof window === "undefined") return;
  const e = getEntry(key, () => Promise.resolve(data), data);
  if (e.fetchedAt && Date.now() - e.fetchedAt < FRESH_MS) return;
  e.fetchedAt = Date.now();
  setEntry(e, { data, hasData: true, loading: false, error: null, fetchedAt: e.fetchedAt });
  persistCache(key, data);
}

/** 저장 후 공유 화면을 갱신한다. */
export function invalidate(key: string) {
  const e = store.get(key);
  if (e) {
    e.fetchedAt = 0;
    void refresh(key);
  }
}
