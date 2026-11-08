"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { ActionBar } from "@/components/layout/action-bar";
import { PackingButton } from "@/components/assistant/feature-tools";
import { useState } from "react";
import { ListChecks, Plus } from "@/components/icons";
import { toast } from "sonner";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { BottomSheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { ChecklistCard } from "@/components/checklist/checklist-card";
import { useTrip } from "@/components/trip/trip-provider";
import { useChecklists } from "@/hooks/use-trip-data";
import { CHECKLIST_TEMPLATES } from "@/lib/checklist-templates";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
type Scope = "shared" | "personal";
export default function ChecklistPage() {
    const translateUI = useTranslation();
    const { trip, me } = useTrip();
    const { data: lists, setData } = useChecklists(trip.id);
    const [scope, setScope] = useState<Scope>("shared");
    const [open, setOpen] = useState(false);
    const [title, setTitle] = useState("");
    const [saving, setSaving] = useState(false);
    const visible = lists.filter((l) => (scope === "shared" ? l.user_id === null : l.user_id === me.id));
    const create = async (name: string, items: string[] = []) => {
        if (!name.trim())
            return;
        setSaving(true);
        const supabase = createClient();
        const { data, error } = await supabase
            .from("checklists")
            .insert({
            trip_id: trip.id,
            title: name.trim(),
            user_id: scope === "personal" ? me.id : null,
        })
            .select()
            .single();
        if (!error && data && items.length) {
            await supabase.from("checklist_items").insert(items.map((content, i) => ({
                checklist_id: data.id,
                content,
                order_index: i + 1,
            })));
        }
        setSaving(false);
        if (error)
            return toast.error(translateUI("목록을 만들지 못했어요."));
        setTitle("");
        setOpen(false);
        toast.success(translateUI("체크리스트를 만들었어요."));
    };
    return (<TabPage withAction>
      <PageHeader title={translateUI("체크리스트")} back={`/trips/${trip.id}/more`}/>
      <div className="mb-3">
        <PackingButton />
      </div>
      <div className="mb-4 grid grid-cols-2 rounded-2xl bg-surface p-1">
        {translateUI((["shared", "personal"] as Scope[]).map((s) => (<button key={s} type="button" onClick={() => setScope(s)} className={cn("h-11 rounded-xl text-sm font-bold", scope === s ? "bg-white text-primary shadow" : "text-ink-muted")}>
            {translateUI(s === "shared" ? "공용" : "개인 (나만 보기)")}
          </button>)))}
      </div>

      {translateUI(visible.length === 0 ? (<Card>
          <EmptyState icon={<ListChecks className="h-8 w-8"/>} title={translateUI(scope === "shared" ? "함께 챙길 목록이 없어요" : "나만의 짐 목록을 만들어 보세요")} description={translateUI("템플릿으로 빠르게 시작할 수 있어요.")}/>
        </Card>) : (<div className="flex flex-col gap-4">
          {translateUI(visible.map((l) => (<ChecklistCard key={l.id} list={l} onLocalChange={setData}/>)))}
        </div>))}

      <ActionBar>
        <Button size="lg" className="w-full shadow-lg" onClick={() => setOpen(true)}>
          <Plus />
          {translateUI(scope === "shared" ? "공용 목록 추가" : "개인 목록 추가")}
        </Button>
      </ActionBar>

      <BottomSheet open={open} onOpenChange={setOpen} title={translateUI(scope === "shared" ? "공용 체크리스트" : "개인 체크리스트")}>
        <div className="flex flex-col gap-5">
          <form onSubmit={(e) => {
            e.preventDefault();
            create(title);
        }}>
            <Label htmlFor="cl-title">{translateUI("새 목록")}</Label>
            <div className="flex gap-2">
              <Input id="cl-title" placeholder={translateUI("예) 쇼핑 리스트")} value={title} onChange={(e) => setTitle(e.target.value)}/>
              <Button type="submit" disabled={saving || !title.trim()}>{translateUI("만들기")}</Button>
            </div>
          </form>
          <div>
            <p className="mb-2 text-sm font-semibold">{translateUI("템플릿으로 시작")}</p>
            <div className="grid grid-cols-2 gap-2">
              {translateUI(CHECKLIST_TEMPLATES.map((t) => (<button key={t.id} type="button" disabled={saving} onClick={() => create(t.title, t.items)} className="flex flex-col items-start gap-1 rounded-2xl bg-surface p-4 text-left active:scale-[0.98]">
                  <span className="text-2xl">{translateUI(t.emoji)}</span>
                  <span className="font-bold">{translateUI(t.title)}</span>
                  <span className="text-xs text-ink-muted">{translateUI(t.items.length)}{translateUI("개 항목")}</span>
                </button>)))}
            </div>
          </div>
        </div>
      </BottomSheet>
    </TabPage>);
}
