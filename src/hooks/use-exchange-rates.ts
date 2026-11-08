"use client";

import { useCallback, useEffect, useState } from "react";

type Rates = { rates: Record<string, number>; timestamp: number; source: "live" | "fallback" };

let cache: Rates | null = null;
let inflight: Promise<Rates> | null = null;

async function load(): Promise<Rates> {
  if (cache) return cache;
  if (!inflight) {
    inflight = fetch("/api/exchange")
      .then((r) => r.json())
      .then((d: Rates) => {
        cache = d;
        try {
          localStorage.setItem("rf:rates", JSON.stringify(d));
        } catch {}
        return d;
      })
      .catch(() => {
        const stored = typeof window !== "undefined" ? localStorage.getItem("rf:rates") : null;
        if (stored) return JSON.parse(stored) as Rates;
        throw new Error("rates unavailable");
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export function convertWith(rates: Record<string, number>, amount: number, from: string, to: string) {
  if (from === to) return amount;
  const f = rates[from];
  const t = rates[to];
  if (!f || !t) return NaN;
  return (amount / f) * t;
}

export function useExchangeRates() {
  const [data, setData] = useState<Rates | null>(cache);

  useEffect(() => {
    let alive = true;
    load()
      .then((d) => alive && setData(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const convert = useCallback(
    (amount: number, from: string, to = "KRW") => (from === to ? amount : data ? convertWith(data.rates, amount, from, to) : NaN),
    [data]
  );

  return { ready: Boolean(data), convert, timestamp: data?.timestamp ?? null, source: data?.source ?? null, rates: data?.rates ?? null };
}
