"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Drop, MapPin, SunHorizon, Thermometer, Wind, type AppIcon } from "@/components/icons";
import type { CurrentWeather, DailyWeather } from "@/app/api/weather/route";
import { conditionFor, timeOf, type Condition } from "@/lib/weather";
import { cn } from "@/lib/utils";

/** 날씨에 따라 천천히 움직이는 그라데이션 배경 */
export function WeatherBackdrop({ cond, className }: { cond: Condition; className?: string }) {
  const reduce = useReducedMotion();
  const [a, b, c] = cond.gradient;
  const loop = (d: number) => (reduce ? { duration: 0 } : { duration: d, repeat: Infinity, repeatType: "mirror" as const, ease: "easeInOut" as const });
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className="absolute inset-0 transition-[background] duration-700" style={{ background: `linear-gradient(165deg, ${a} 0%, ${b} 55%, ${c} 100%)` }} />
      <motion.div
        className="absolute -right-16 -top-20 h-64 w-64 rounded-full opacity-50 blur-3xl"
        style={{ background: cond.accent }}
        animate={reduce ? undefined : { x: [0, -30, 10], y: [0, 20, -10], scale: [1, 1.15, 0.95] }}
        transition={loop(14)}
      />
      <motion.div
        className="absolute -bottom-24 -left-16 h-56 w-56 rounded-full opacity-30 blur-3xl"
        style={{ background: c }}
        animate={reduce ? undefined : { x: [0, 40, -10], y: [0, -20, 10] }}
        transition={loop(18)}
      />
      {cond.kind === "rain" || cond.kind === "thunder" ? <RainStreaks /> : null}
      <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_0%,rgba(255,255,255,0.18),transparent_60%)]" />
    </div>
  );
}

function RainStreaks() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <>
      {Array.from({ length: 14 }).map((_, i) => (
        <motion.span
          key={i}
          className="absolute top-0 h-6 w-px rounded-full bg-white/30"
          style={{ left: `${(i * 71) % 100}%` }}
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 260, opacity: [0, 1, 0] }}
          transition={{ duration: 1.4 + (i % 4) * 0.25, repeat: Infinity, delay: (i * 0.37) % 1.6, ease: "linear" }}
        />
      ))}
    </>
  );
}

function Stat({ icon: Icon, label, value }: { icon: AppIcon; label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-2xl bg-white/[0.14] px-3 py-2.5 ring-1 ring-inset ring-white/15 backdrop-blur-md">
      <span className="flex items-center gap-1 text-[11px] font-semibold text-white/70">
        <Icon aria-hidden weight="bold" className="h-3.5 w-3.5" />
        {label}
      </span>
      <span className="text-[17px] font-bold tabular">{value}</span>
    </div>
  );
}

export function WeatherHero({ place, current, today }: { place: string; current: CurrentWeather; today?: DailyWeather }) {
  const cond = conditionFor(current.id, current.night);
  const reduce = useReducedMotion();
  return (
    <div className="relative isolate overflow-hidden rounded-[28px] p-5 text-white shadow-float">
      <WeatherBackdrop cond={cond} />
      <div className="relative flex items-start justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-1 text-sm font-semibold text-white/85">
            <MapPin weight="fill" className="h-4 w-4" />
            <span className="truncate">{place}</span>
          </p>
          <p className="mt-0.5 text-xs font-medium text-white/60">현지 {timeOf(current.time)} 기준</p>
        </div>
        <motion.span
          animate={reduce ? undefined : { y: [0, -5, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          className="drop-shadow-[0_6px_16px_rgba(0,0,0,0.18)]"
        >
          <cond.Icon aria-hidden weight="duotone" className="h-16 w-16" style={{ color: cond.accent }} />
        </motion.span>
      </div>
      <div className="relative -mt-2 flex items-end gap-3">
        <span className="text-[84px] font-extralight leading-none tracking-tighter tabular">{current.temp}°</span>
        <div className="mb-3 min-w-0">
          <p className="text-lg font-bold leading-tight">{cond.label}</p>
          {today && (
            <p className="text-sm font-semibold text-white/75 tabular">
              최고 {today.max}° · 최저 {today.min}°
            </p>
          )}
        </div>
      </div>
      <div className="relative mt-4 grid grid-cols-3 gap-2">
        <Stat icon={Thermometer} label="체감" value={`${current.feels_like}°`} />
        <Stat icon={Drop} label="습도" value={`${current.humidity}%`} />
        <Stat icon={Wind} label="바람" value={`${current.wind}m/s`} />
      </div>
      {(current.sunrise || current.sunset) && (
        <p className="relative mt-3 flex items-center gap-1.5 text-xs font-semibold text-white/70 tabular">
          <SunHorizon weight="bold" className="h-4 w-4" />
          일출 {timeOf(current.sunrise) ?? "-"} · 일몰 {timeOf(current.sunset) ?? "-"}
        </p>
      )}
    </div>
  );
}
