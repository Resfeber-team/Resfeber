import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl bg-white p-4 shadow-card", className)} {...props} />;
}

export function Badge({ className, color, ...props }: React.HTMLAttributes<HTMLSpanElement> & { color?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full bg-primary/[0.08] px-2.5 py-0.5 text-xs font-semibold text-primary", className)}
      style={color ? { backgroundColor: `${color}1A`, color } : undefined}
      {...props}
    />
  );
}

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("relative overflow-hidden rounded-xl bg-ink/[0.05]", className)} {...props}>
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-white/60 to-transparent" />
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      {icon && <div className="mb-2 flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-soft text-primary [&_svg]:h-8 [&_svg]:w-8">{icon}</div>}
      <p className="text-base font-bold">{title}</p>
      {description && <p className="max-w-[260px] text-sm leading-relaxed text-ink-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** 목록 그룹 (iOS 스타일 inset grouped list) */
export function ListGroup({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("divide-y divide-border/70 overflow-hidden rounded-2xl bg-white shadow-card", className)} {...props} />;
}
