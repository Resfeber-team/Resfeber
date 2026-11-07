import * as React from "react";
import { cn } from "@/lib/utils";

type ChipProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean; color?: string; size?: "default" | "sm" };

export function Chip({ selected, color, className, style, size = "default", ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-semibold transition-all duration-200 ease-spring active:scale-95 [&_svg]:size-4",
        size === "sm" ? "h-8 px-3 text-[13px]" : "h-10 min-w-touch px-4 text-sm",
        selected ? "bg-ink text-white shadow-[0_4px_12px_-4px_rgba(15,18,34,0.4)]" : "bg-white text-ink shadow-[0_1px_2px_rgba(15,18,34,0.06)] ring-1 ring-border hover:bg-fill",
        className
      )}
      style={selected && color ? { backgroundColor: color, ...style } : style}
      {...props}
    />
  );
}
