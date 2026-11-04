"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ExternalLink, GripVertical, Pencil, Search, Star } from "lucide-react";
import { Badge } from "@/components/ui/card";
import { CATEGORY_META } from "@/lib/constants";
import { hhmm } from "@/lib/datetime";
import { isMeal, SCHEDULE_META } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import type { Marker, ScheduleItem } from "@/types/db";

type Props = {
  item: ScheduleItem;
  marker?: Marker | null;
  onOpen: () => void;
  onEdit?: () => void;
  badge?: React.ReactNode;
};

export function TimelineItem({ item, marker, onOpen, onEdit, badge }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const meta = SCHEDULE_META[item.type];
  const meal = isMeal(item.type);
  const title = item.title || marker?.name;
  const color = item.type === "flight" ? "#3730A3" : marker ? CATEGORY_META[marker.category].color : meal ? "#E74C3C" : "#6366F1";

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("relative flex gap-3 pl-1", isDragging && "z-10 opacity-80")}
    >
      <div className="flex w-12 shrink-0 flex-col items-center pt-3">
        <span className="text-xs font-bold text-ink-muted">{hhmm(item.time) ?? "--:--"}</span>
        <span className="mt-1.5 h-3 w-3 rounded-full ring-4 ring-background" style={{ backgroundColor: color }} />
      </div>
      <div
        className={cn(
          "mb-3 flex min-h-[64px] flex-1 items-stretch rounded-2xl bg-white shadow-sm ring-1 ring-border/60",
          meal && !title && "border-2 border-dashed border-light bg-white/60 shadow-none ring-0",
          isDragging && "shadow-lg"
        )}
      >
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 px-4 py-3 text-left">
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 whitespace-nowrap text-xs font-bold text-ink-muted">
            <span aria-hidden="true">{meta.emoji}</span>
            {meta.label}
            {item.tabelog_score != null && (
              <span className="inline-flex items-center gap-0.5 text-accent">
                <Star className="h-3 w-3 fill-accent" />
                타베로그 {item.tabelog_score.toFixed(2)}
              </span>
            )}
          </p>
          {title ? (
            <p className="mt-0.5 truncate text-base font-bold">{title}</p>
          ) : (
            <p className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-secondary">
              <Search className="h-4 w-4" />
              식당 찾기
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {item.tabelog_budget && <Badge>{item.tabelog_budget}</Badge>}
            {badge}
          </div>
        </button>
        {item.tabelog_url && (
          <a
            href={item.tabelog_url}
            target="_blank"
            rel="noreferrer"
            className="flex w-14 shrink-0 flex-col items-center justify-center gap-0.5 border-l border-border/60 text-[11px] font-bold text-secondary"
          >
            <ExternalLink className="h-4 w-4" />
            예약
          </a>
        )}
        {onEdit && (
          <button type="button" aria-label="편집" onClick={onEdit} className="flex w-10 shrink-0 items-center justify-center text-ink-muted">
            <Pencil className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          aria-label="순서 변경"
          className="flex w-10 shrink-0 touch-none items-center justify-center text-light"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-5 w-5" />
        </button>
      </div>
    </li>
  );
}
