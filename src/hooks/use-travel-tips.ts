"use client";
import { useCallback, useSyncExternalStore } from "react";

type TipPrefs = { enabled: boolean; dismissed: string[] };
const KEY = "masil:travel-tips";
/** 이름 변경 전 키 (기존 설정을 이어받는다) */
const LEGACY_KEY = "resfeber:travel-tips";
const DEFAULT: TipPrefs = { enabled: true, dismissed: [] };
const listeners = new Set<() => void>();
let cache: TipPrefs | null = null;

function read(): TipPrefs {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY);
    cache = raw ? { ...DEFAULT, ...JSON.parse(raw) } : DEFAULT;
  } catch {
    cache = DEFAULT;
  }
  return cache!;
}

function write(next: TipPrefs) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* 저장 불가 시 메모리로만 유지 */ }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** 꿀팁 카드 표시 여부와 숨긴 꿀팁 목록 (기기별 설정) */
export function useTravelTips() {
  const prefs = useSyncExternalStore(subscribe, read, () => DEFAULT);
  const setEnabled = useCallback((enabled: boolean) => write({ ...read(), enabled }), []);
  const dismiss = useCallback((id: string) => write({ ...read(), dismissed: Array.from(new Set(read().dismissed.concat(id))) }), []);
  const reset = useCallback(() => write({ ...read(), dismissed: [] }), []);
  return { ...prefs, setEnabled, dismiss, reset };
}
