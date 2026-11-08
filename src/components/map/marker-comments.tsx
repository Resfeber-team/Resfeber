"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { ko } from "date-fns/locale";
import { Send, Trash2 } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/user-avatar";
import { useTrip } from "@/components/trip/trip-provider";
import { useLiveQuery, unwrap } from "@/hooks/use-live-query";
import { createClient } from "@/lib/supabase/client";
import type { MarkerComment } from "@/types/db";
export function MarkerComments({ markerId }: {
    markerId: string;
}) {
    const translateUI = useTranslation();
    const { me, memberById, memberName } = useTrip();
    const supabase = createClient();
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const { data: comments, setData } = useLiveQuery<MarkerComment[]>(`comments:${markerId}`, () => unwrap(supabase.from("marker_comments").select("*").eq("marker_id", markerId).order("created_at")), [{ table: "marker_comments", filter: `marker_id=eq.${markerId}` }], []);
    const send = async (e: React.FormEvent) => {
        e.preventDefault();
        const content = text.trim();
        if (!content)
            return;
        setSending(true);
        const { data, error } = await supabase.from("marker_comments").insert({ marker_id: markerId, user_id: me.id, content }).select().single();
        setSending(false);
        if (error || !data)
            return toast.error(translateUI("코멘트를 남기지 못했어요."));
        setText("");
        setData((prev) => (prev.some((c) => c.id === data.id) ? prev : [...prev, data as MarkerComment]));
    };
    const remove = async (id: string) => {
        setData((prev) => prev.filter((c) => c.id !== id));
        await supabase.from("marker_comments").delete().eq("id", id);
    };
    return (<section>
      <h3 className="mb-2 text-sm font-bold">{translateUI("코멘트 ")}{translateUI(comments.length > 0 && <span className="text-secondary">{translateUI(comments.length)}</span>)}</h3>
      <ul className="flex flex-col gap-3">
        {translateUI(comments.map((c) => {
            const member = memberById(c.user_id);
            const mine = c.user_id === me.id;
            return (<li key={c.id} className="flex items-start gap-2">
              <UserAvatar id={c.user_id} name={member?.profile?.display_name} src={member?.profile?.avatar_url} size={28}/>
              <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-surface px-3 py-2">
                <p className="text-xs font-semibold text-ink-muted">
                  {translateUI(memberName(c.user_id))} · {translateUI(formatDistanceToNow(new Date(c.created_at), { addSuffix: true, locale: ko }))}
                </p>
                <p className="whitespace-pre-wrap break-words text-sm">{translateUI(c.content)}</p>
              </div>
              {translateUI(mine && (<button type="button" aria-label={translateUI("코멘트 삭제")} onClick={() => remove(c.id)} className="flex h-10 w-10 items-center justify-center text-ink-muted">
                  <Trash2 className="h-4 w-4"/>
                </button>))}
            </li>);
        }))}
        {translateUI(comments.length === 0 && <li className="text-sm text-ink-muted">{translateUI("첫 코멘트를 남겨보세요.")}</li>)}
      </ul>
      <form onSubmit={send} className="mt-3 flex gap-2">
        <Input placeholder={translateUI("코멘트 입력")} value={text} onChange={(e) => setText(e.target.value)} maxLength={300}/>
        <Button type="submit" size="icon" aria-label={translateUI("보내기")} disabled={sending || !text.trim()}>
          <Send />
        </Button>
      </form>
    </section>);
}
