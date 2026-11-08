"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useState } from "react";
import { Check, Plus, Trash2, X } from "@/components/icons";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/user-avatar";
import { useTrip } from "@/components/trip/trip-provider";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Checklist, ChecklistItem } from "@/types/db";
export function ChecklistCard({ list, onLocalChange }: {
    list: Checklist;
    onLocalChange: (updater: (prev: Checklist[]) => Checklist[]) => void;
}) {
    const translateUI = useTranslation();
    const { me, memberById, memberName } = useTrip();
    const supabase = createClient();
    const [text, setText] = useState("");
    const items = [...(list.checklist_items ?? [])].sort((a, b) => a.order_index - b.order_index);
    const done = items.filter((i) => i.checked).length;
    const shared = list.user_id === null;
    const patchItem = (id: string, patch: Partial<ChecklistItem>) => onLocalChange((prev) => prev.map((l) => (l.id === list.id ? { ...l, checklist_items: (l.checklist_items ?? []).map((i) => (i.id === id ? { ...i, ...patch } : i)) } : l)));
    const toggle = async (item: ChecklistItem) => {
        const patch = { checked: !item.checked, checked_by: !item.checked ? me.id : null };
        patchItem(item.id, patch);
        const { error } = await supabase.from("checklist_items").update(patch).eq("id", item.id);
        if (error)
            toast.error(translateUI("저장하지 못했어요."));
    };
    const add = async (e: React.FormEvent) => {
        e.preventDefault();
        const content = text.trim();
        if (!content)
            return;
        setText("");
        const { error } = await supabase
            .from("checklist_items")
            .insert({ checklist_id: list.id, content, order_index: (items.at(-1)?.order_index ?? 0) + 1 });
        if (error)
            toast.error(translateUI("추가하지 못했어요."));
    };
    const removeItem = async (id: string) => {
        onLocalChange((prev) => prev.map((l) => (l.id === list.id ? { ...l, checklist_items: (l.checklist_items ?? []).filter((i) => i.id !== id) } : l)));
        await supabase.from("checklist_items").delete().eq("id", id);
    };
    const removeList = async () => {
        if (!window.confirm(translateUI(`'${list.title}' 목록을 삭제할까요?`)))
            return;
        onLocalChange((prev) => prev.filter((l) => l.id !== list.id));
        await supabase.from("checklists").delete().eq("id", list.id);
    };
    return (<Card className="flex flex-col gap-2 p-0">
      <div className="flex items-center gap-2 px-4 pt-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-bold">{translateUI(list.title)}</p>
          <p className="text-xs text-ink-muted">
            {translateUI(done)}/{translateUI(items.length)}{translateUI("완료")}</p>
        </div>
        <button type="button" aria-label={translateUI("목록 삭제")} onClick={removeList} className="flex h-10 w-10 items-center justify-center text-ink-muted">
          <Trash2 className="h-4 w-4"/>
        </button>
      </div>
      <div className="mx-4 h-1.5 overflow-hidden rounded-full bg-surface">
        <div className="h-full rounded-full bg-success transition-all" style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }}/>
      </div>
      <ul>
        {translateUI(items.map((item) => {
            const by = item.checked_by ? memberById(item.checked_by) : undefined;
            return (<li key={item.id} className="group flex items-center">
              <button type="button" onClick={() => toggle(item)} aria-pressed={item.checked} className="flex min-h-touch flex-1 items-center gap-3 px-4 text-left">
                <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition", item.checked ? "border-success bg-success text-white" : "border-light")}>
                  {translateUI(item.checked && <Check className="h-4 w-4"/>)}
                </span>
                <span className={cn("flex-1", item.checked && "text-ink-muted line-through")}>{translateUI(item.content)}</span>
                {translateUI(shared && item.checked && item.checked_by && (<span className="flex items-center gap-1 text-xs text-ink-muted">
                    <UserAvatar id={item.checked_by} name={by?.profile?.display_name} src={by?.profile?.avatar_url} size={20} className="ring-0"/>
                    {translateUI(memberName(item.checked_by))}
                  </span>))}
              </button>
              <button type="button" aria-label={translateUI("항목 삭제")} onClick={() => removeItem(item.id)} className="flex h-12 w-12 items-center justify-center text-light">
                <X className="h-4 w-4"/>
              </button>
            </li>);
        }))}
      </ul>
      <form onSubmit={add} className="flex items-center gap-2 border-t border-border/60 px-4 py-2">
        <Plus className="h-5 w-5 text-secondary"/>
        <Input className="h-11 border-0 px-1 focus-visible:ring-0" placeholder={translateUI("항목 추가")} value={text} onChange={(e) => setText(e.target.value)} maxLength={80}/>
      </form>
    </Card>);
}
