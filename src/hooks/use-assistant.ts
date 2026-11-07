"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useOnline } from "@/hooks/use-online";

let capability: Promise<boolean> | null = null;
export function useAssistantAvailable() {
  const online = useOnline();
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (!online) return;
    let alive = true;
    capability ??= fetch("/api/assistant")
      .then(async (r) => r.ok && (await r.json()).available === true)
      .catch(() => {
        capability = null;
        return false;
      });
    capability.then((value) => {
      if (alive) setAvailable(value);
    });
    return () => {
      alive = false;
    };
  }, [online]);
  return available && online;
}

export function useAssistantRequest<T>(feature: string, tripId: string) {
  const [result, setResult] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const cancel = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
  }, []);
  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [tripId],
  );
  const run = async (body: Record<string, unknown> = {}) => {
    cancel();
    const next = new AbortController();
    controller.current = next;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch(`/api/assistant/${feature}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, tripId }),
        signal: next.signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "응답을 불러오지 못했어요.");
      if (!next.signal.aborted) {
        setResult(data.result);
        return data.result as T;
      }
    } catch (e) {
      if (!next.signal.aborted) setError(e instanceof Error ? e.message : "다시 시도해 주세요.");
    } finally {
      if (controller.current === next) {
        controller.current = null;
        setBusy(false);
      }
    }
    return null;
  };
  return { result, setResult, busy, error, run, cancel };
}
