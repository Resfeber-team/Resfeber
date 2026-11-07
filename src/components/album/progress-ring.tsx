import { cn } from "@/lib/utils";

/** 원형 진행률 (0~1) */
export function ProgressRing({
  value,
  size = 40,
  stroke = 3,
  className,
  trackClassName = "stroke-white/30",
  barClassName = "stroke-white",
}: {
  value: number;
  size?: number;
  stroke?: number;
  className?: string;
  trackClassName?: string;
  barClassName?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={cn("-rotate-90", className)} aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={trackClassName} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - v)}
        className={cn("transition-[stroke-dashoffset] duration-300 ease-out", barClassName)}
      />
    </svg>
  );
}
