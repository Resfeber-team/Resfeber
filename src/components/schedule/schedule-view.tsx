"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { ArrowDownWideNarrow, MapPin, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { useTrip } from "@/components/trip/trip-provider";
import { DayPager, useSwipe } from "@/components/schedule/day-pager";
import { ScheduleItemSheet, type ItemDraft } from "@/components/schedule/item-sheet";
import { TimelineItem } from "@/components/schedule/timeline-item";
import { useScheduleItems } from "@/hooks/use-trip-data";
import { todayISO, tripDays } from "@/lib/date";
import { insertByTime, isMeal, renumber, sortByTime, sortItems } from "@/lib/schedule";
import { createClient } from "@/lib/supabase/client";
import type { Marker, ScheduleItem } from "@/types/db";

export type ScheduleSlots = {
  header?: (date: string) => React.ReactNode;
  footer?: (date: string, items: ScheduleItem[]) => React.ReactNode;
  itemBadge?: (item: ScheduleItem, marker: Marker | null, date: string) => React.ReactNode;
  addPlace?: (opts: { category: Marker["category"]; date: string; onCreated: (m: Marker) => void }) => void;
  createPoll?: (item: ScheduleItem) => void;
};

export function ScheduleView({ slots }: { slots?: ScheduleSlots }) {
  const router = useRouter();
  const { trip, markers, setFocusMarkerId } = useTrip();
  const supabase = createClient();
  const { data: allItems, setData } = useScheduleItems(trip.id);
  const days = useMemo(() => tripDays(trip.start_date, trip.end_date), [trip.start_date, trip.end_date]);
  const [index, setIndex] = useState(() => Math.max(0, days.indexOf(todayISO())));
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleItem | null>(null);
  const [pendingMarkerId, setPendingMarkerId] = useState<string | null>(null);

  const date = days[Math.min(index, days.length - 1)];

  useEffect(() => {
    supabase.rpc("ensure_meal_slots", { tid: trip.id }).then(({ error }) => {
      if (error) console.error(error);
    });
  }, [supabase, trip.id, trip.start_date, trip.end_date]);

  const items = useMemo(() => sortItems(allItems.filter((i) => i.date === date)), [allItems, date]);
  const markerById = useCallback((id: string | null) => (id ? markers.find((m) => m.id === id) ?? null : null), [markers]);
  const scheduledMarkerIds = new Set(allItems.map((i) => i.marker_id).filter(Boolean));
  const unscheduled = markers.filter((m) => m.date_tag === date && !scheduledMarkerIds.has(m.id));

  const swipe = useSwipe(
    () => setIndex((i) => Math.min(days.length - 1, i + 1)),
    () => setIndex((i) => Math.max(0, i - 1))
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const persistOrder = async (ordered: ScheduleItem[]) => {
    const { next, changed } = renumber(ordered);
    setData((prev) => [...prev.filter((i) => i.date !== date), ...next]);
    const results = await Promise.all(changed.map((it) => supabase.from("schedule_items").update({ order_index: it.order_index }).eq("id", it.id)));
    if (results.some((r) => r.error)) toast.error("순서를 저장하지 못했어요.");
  };

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = items.findIndex((i) => i.id === active.id);
    const to = items.findIndex((i) => i.id === over.id);
    persistOrder(arrayMove(items, from, to));
  };

  const linkMarkerDate = async (markerId: string | null, d: string) => {
    if (!markerId) return;
    const m = markerById(markerId);
    if (m && m.date_tag !== d) await supabase.from("markers").update({ date_tag: d }).eq("id", markerId);
  };

  const saveItem = async (draft: ItemDraft) => {
    const { id, ...fields } = draft;
    if (id) {
      const before = allItems.find((i) => i.id === id);
      const { error } = await supabase.from("schedule_items").update(fields).eq("id", id);
      if (error) return void toast.error("저장하지 못했어요.");
      await linkMarkerDate(fields.marker_id, fields.date);
      const updated = { ...(before as ScheduleItem), ...fields };
      const others = items.filter((i) => i.id !== id);
      if (before?.time !== fields.time) await persistOrder(insertByTime(others, updated));
      else setData((prev) => prev.map((i) => (i.id === id ? updated : i)));
      return;
    }
    const { data, error } = await supabase
      .from("schedule_items")
      .insert({ ...fields, trip_id: trip.id, order_index: 9999 })
      .select()
      .single();
    if (error || !data) return void toast.error("일정을 추가하지 못했어요.");
    await linkMarkerDate(fields.marker_id, fields.date);
    await persistOrder(insertByTime(items, data as ScheduleItem));
    toast.success("일정에 추가했어요.");
  };

  const deleteItem = async (item: ScheduleItem) => {
    if (isMeal(item.type)) {
      const cleared = { title: null, marker_id: null, tabelog_url: null, tabelog_score: null, tabelog_budget: null };
      setData((prev) => prev.map((i) => (i.id === item.id ? { ...i, ...cleared } : i)));
      await supabase.from("schedule_items").update(cleared).eq("id", item.id);
      return;
    }
    setData((prev) => prev.filter((i) => i.id !== item.id));
    const { error } = await supabase.from("schedule_items").delete().eq("id", item.id);
    if (error) toast.error("삭제하지 못했어요.");
  };

  const quickAdd = async (m: Marker) => {
    await saveItem({
      date,
      time: null,
      type: m.category === "hotel" ? "checkin" : "spot",
      title: m.name,
      marker_id: m.id,
      flight_id: null,
      tabelog_url: null,
      tabelog_score: null,
      tabelog_budget: null,
    });
  };

  const openItem = (item: ScheduleItem) => {
    const marker = markerById(item.marker_id);
    if (marker) {
      setFocusMarkerId(marker.id);
      router.push(`/trips/${trip.id}/map`);
      return;
    }
    if (item.type === "flight") {
      router.push(`/trips/${trip.id}/more/flights`);
      return;
    }
    setEditing(item);
    setPendingMarkerId(null);
    setSheetOpen(true);
  };

  if (!date) return null;

  return (
    <div {...swipe} className="min-h-[70dvh]">
      <div className="sticky top-0 z-20 -mx-4 bg-background/95 px-2 pb-2 pt-safe backdrop-blur">
        <DayPager days={days} index={index} onChange={setIndex} />
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-2">
          {days.map((d, i) => (
            <button
              key={d}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Day ${i + 1}`}
              className={`h-1.5 min-w-[24px] flex-1 rounded-full ${i === index ? "bg-primary" : "bg-light/60"}`}
            />
          ))}
        </div>
      </div>

      {slots?.header?.(date)}

      <div className="mt-3 flex items-center justify-between">
        <h2 className="text-sm font-bold text-ink-muted">타임라인</h2>
        <Button variant="ghost" size="sm" onClick={() => persistOrder(sortByTime(items))}>
          <ArrowDownWideNarrow />
          시간순 정렬
        </Button>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          <ol className="relative mt-1 before:absolute before:bottom-6 before:left-[29px] before:top-6 before:w-0.5 before:bg-light/60">
            {items.map((item) => {
              const marker = markerById(item.marker_id);
              return (
                <TimelineItem
                  key={item.id}
                  item={item}
                  marker={marker}
                  onOpen={() => openItem(item)}
                  onEdit={
                    item.type === "flight"
                      ? undefined
                      : () => {
                          setEditing(item);
                          setPendingMarkerId(null);
                          setSheetOpen(true);
                        }
                  }
                  badge={slots?.itemBadge?.(item, marker, date)}
                />
              );
            })}
          </ol>
        </SortableContext>
      </DndContext>

      {unscheduled.length > 0 && (
        <section className="mt-4 rounded-2xl bg-surface p-4">
          <p className="mb-2 text-sm font-bold">이 날 가기로 한 장소</p>
          <div className="flex flex-wrap gap-2">
            {unscheduled.map((m) => (
              <Chip key={m.id} onClick={() => quickAdd(m)}>
                <MapPin className="h-4 w-4 text-secondary" />
                {m.name}
                <Plus className="h-4 w-4" />
              </Chip>
            ))}
          </div>
        </section>
      )}

      <Button
        variant="soft"
        size="lg"
        className="mt-4 w-full"
        onClick={() => {
          setEditing(null);
          setPendingMarkerId(null);
          setSheetOpen(true);
        }}
      >
        <Plus />
        일정 추가
      </Button>

      {slots?.footer?.(date, items)}

      <ScheduleItemSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        date={date}
        item={editing}
        onSave={saveItem}
        onDelete={deleteItem}
        pendingMarkerId={pendingMarkerId}
        onAddPlace={
          slots?.addPlace
            ? (category) =>
                slots.addPlace!({
                  category,
                  date,
                  onCreated: (m) => setPendingMarkerId(m.id),
                })
            : undefined
        }
        onCreatePoll={slots?.createPoll}
      />
    </div>
  );
}
