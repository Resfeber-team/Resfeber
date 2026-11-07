"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Crown, RefreshCw, Share2, UserMinus } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { UserAvatar } from "@/components/user-avatar";
import { useTrip } from "@/components/trip/trip-provider";
import { createClient } from "@/lib/supabase/client";

export function MembersSection() {
  const router = useRouter();
  const { trip, me, members, memberName, isOwner } = useTrip();
  const [code, setCode] = useState(trip.invite_code);
  const supabase = createClient();
  const inviteUrl = typeof window !== "undefined" ? `${window.location.origin}/join/${code}` : `/join/${code}`;

  const copy = async () => {
    await navigator.clipboard.writeText(inviteUrl);
    toast.success("초대 링크를 복사했어요.");
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${trip.name} 여행방 초대`, text: `Resfeber에서 '${trip.name}' 여행을 함께 준비해요!`, url: inviteUrl });
        return;
      } catch {
        return;
      }
    }
    copy();
  };

  const regenerate = async () => {
    if (!window.confirm("초대 코드를 새로 만들까요? 기존 링크는 더 이상 사용할 수 없어요.")) return;
    const { data, error } = await supabase.rpc("regenerate_invite_code", { tid: trip.id });
    if (error || !data) return toast.error("새 코드를 만들지 못했어요.");
    setCode(data as string);
    toast.success("새 초대 코드를 만들었어요.");
  };

  const kick = async (userId: string) => {
    if (!window.confirm(`${memberName(userId)}님을 여행방에서 내보낼까요?`)) return;
    const { error } = await supabase.from("trip_members").delete().eq("trip_id", trip.id).eq("user_id", userId);
    if (error) toast.error("내보내지 못했어요.");
  };

  const leave = async () => {
    if (!window.confirm("이 여행방에서 나갈까요?")) return;
    const { error } = await supabase.from("trip_members").delete().eq("trip_id", trip.id).eq("user_id", me.id);
    if (error) return toast.error("나가지 못했어요.");
    router.replace("/trips");
    router.refresh();
  };

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <p className="text-sm font-bold">초대 링크</p>
        <div className="mt-2 flex items-center gap-2 rounded-xl bg-surface px-4 py-3">
          <span className="flex-1 font-mono text-lg font-bold tracking-widest text-primary">{code}</span>
          {isOwner && (
            <button type="button" onClick={regenerate} aria-label="코드 재발급" className="flex h-10 w-10 items-center justify-center text-ink-muted">
              <RefreshCw className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={copy}>
            <Copy />
            링크 복사
          </Button>
          <Button variant="secondary" onClick={share}>
            <Share2 />
            공유하기
          </Button>
        </div>
      </div>
      <div>
        <p className="text-sm font-bold">멤버 {members.length}명</p>
        <ul className="mt-2">
          {members.map((m) => (
            <li key={m.user_id} className="flex min-h-touch items-center gap-3">
              <UserAvatar id={m.user_id} name={m.profile?.display_name} src={m.profile?.avatar_url} size={36} />
              <span className="flex-1">
                <span className="flex items-center gap-1 font-semibold">
                  {m.profile?.display_name ?? "멤버"}
                  {m.user_id === me.id && <span className="text-xs text-ink-muted">(나)</span>}
                  {m.role === "owner" && <Crown className="h-4 w-4 text-accent" />}
                </span>
                <span className="block text-xs text-ink-muted">{m.profile?.email}</span>
              </span>
              {isOwner && m.user_id !== me.id && (
                <button type="button" aria-label="내보내기" onClick={() => kick(m.user_id)} className="flex h-12 w-12 items-center justify-center text-ink-muted">
                  <UserMinus className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
        {!isOwner && (
          <Button variant="ghost" className="mt-2 w-full text-danger" onClick={leave}>
            여행방 나가기
          </Button>
        )}
      </div>
    </Card>
  );
}
