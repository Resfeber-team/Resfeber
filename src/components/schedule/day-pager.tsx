"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatDate } from "@/lib/date";

export function DayPager({ days, index, onChange }: { days: string[]; index: number; onChange: (i: number) => void }) {
  const day = days[index];
  return (
    <div className="flex items-center justify-between">
      <button
        type="button"
        aria-label="이전 날"
        disabled={index === 0}
        onClick={() => onChange(index - 1)}
        className="flex h-12 w-12 items-center justify-center rounded-full text-primary disabled:opacity-30 active:bg-surface"
      >
        <ChevronLeft className="h-6 w-6" />
      </button>
      <div className="text-center">
        <p className="text-xs font-bold text-secondary">DAY {index + 1}</p>
        <p className="text-lg font-bold">{day ? formatDate(day, "M월 d일 (EEE)") : ""}</p>
      </div>
      <button
        type="button"
        aria-label="다음 날"
        disabled={index >= days.length - 1}
        onClick={() => onChange(index + 1)}
        className="flex h-12 w-12 items-center justify-center rounded-full text-primary disabled:opacity-30 active:bg-surface"
      >
        <ChevronRight className="h-6 w-6" />
      </button>
    </div>
  );
}

export function useSwipe(onLeft: () => void, onRight: () => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: React.TouchEvent) => {
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    onTouchEnd: (e: React.TouchEvent) => {
      if (!start.current) return;
      const dx = e.changedTouches[0].clientX - start.current.x;
      const dy = e.changedTouches[0].clientY - start.current.y;
      start.current = null;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (dx < 0) onLeft();
        else onRight();
      }
    },
  };
}
