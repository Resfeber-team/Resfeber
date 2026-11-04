import { CATEGORY_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { MarkerCategory } from "@/types/db";

export function MarkerPin({ category, selected, label }: { category: MarkerCategory; selected?: boolean; label?: string }) {
  const meta = CATEGORY_META[category] ?? CATEGORY_META.other;
  return (
    <div className={cn("flex flex-col items-center transition-transform", selected && "scale-125")}>
      <div
        className={cn("flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-white text-lg shadow-md", selected && "ring-4 ring-primary/40")}
        style={{ backgroundColor: meta.color }}
      >
        <span aria-hidden="true">{meta.emoji}</span>
      </div>
      <div className="-mt-1 h-2.5 w-2.5 rotate-45 border-b-[3px] border-r-[3px] border-white" style={{ backgroundColor: meta.color }} />
      {label && (
        <span className="mt-0.5 max-w-[120px] truncate rounded-md bg-white/95 px-1.5 py-0.5 text-[11px] font-semibold text-ink shadow">{label}</span>
      )}
    </div>
  );
}
