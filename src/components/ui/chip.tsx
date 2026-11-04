import * as React from "react";
import { cn } from "@/lib/utils";

type ChipProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean; color?: string };

export function Chip({ selected, color, className, style, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex h-10 min-w-touch shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors",
        selected ? "border-transparent bg-primary text-white" : "border-border bg-white text-ink hover:bg-surface",
        className
      )}
      style={selected && color ? { backgroundColor: color, ...style } : style}
      {...props}
    />
  );
}
