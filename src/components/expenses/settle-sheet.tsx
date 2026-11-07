"use client";

import { ArrowRight, Check, Copy } from "@/components/icons";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/card";
import { UserAvatar } from "@/components/user-avatar";
import { useTrip } from "@/components/trip/trip-provider";
import { formatMoney } from "@/lib/constants";
import { kakaoPayLink, tossLink, type Transfer } from "@/lib/settlement";
import { createClient } from "@/lib/supabase/client";

export function SettleSheet({ open, onOpenChange, transfers }: { open: boolean; onOpenChange: (o: boolean) => void; transfers: Transfer[] }) {
  const { trip, me, memberById, memberName } = useTrip();

  const markDone = async (t: Transfer) => {
    const { error } = await createClient().from("settlements").insert({ trip_id: trip.id, from_user: t.from, to_user: t.to, amount_krw: t.amount });
    if (error) return toast.error("기록하지 못했어요.");
    toast.success("송금 완료로 기록했어요.");
  };

  const shareText = () =>
    [`[${trip.name}] 정산 결과`, ...transfers.map((t) => `${memberName(t.from)} → ${memberName(t.to)} ${formatMoney(t.amount, "KRW")}`)].join("\n");

  const share = async () => {
    const text = shareText();
    if (navigator.share) {
      try {
        await navigator.share({ title: `${trip.name} 정산`, text });
        return;
      } catch {
        // 사용자가 취소한 경우 클립보드로 대체
      }
    }
    await navigator.clipboard.writeText(text);
    toast.success("정산 내용을 복사했어요.");
  };

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="정산하기" description="최소 송금 횟수로 계산했어요">
      {transfers.length === 0 ? (
        <EmptyState icon={<Check className="h-8 w-8 text-success" />} title="모두 정산됐어요!" description="보내거나 받을 돈이 없어요." />
      ) : (
        <div className="flex flex-col gap-3">
          {transfers.map((t) => {
            const from = memberById(t.from);
            const to = memberById(t.to);
            const involved = t.from === me.id || t.to === me.id;
            const kakao = kakaoPayLink(to?.profile?.kakaopay_code);
            return (
              <div key={`${t.from}-${t.to}`} className={`rounded-2xl p-4 ring-1 ${involved ? "bg-surface ring-secondary/40" : "bg-white ring-border/60"}`}>
                <div className="flex items-center gap-2">
                  <UserAvatar id={t.from} name={from?.profile?.display_name} src={from?.profile?.avatar_url} size={32} />
                  <span className="font-semibold">{memberName(t.from)}</span>
                  <ArrowRight className="h-4 w-4 text-ink-muted" />
                  <UserAvatar id={t.to} name={to?.profile?.display_name} src={to?.profile?.avatar_url} size={32} />
                  <span className="font-semibold">{memberName(t.to)}</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-primary">{formatMoney(t.amount, "KRW")}</p>
                {t.from === me.id && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button asChild className="bg-[#0064FF] hover:bg-[#0064FF]/90">
                      <a href={tossLink(to?.profile?.toss_id, t.amount)}>토스로 송금</a>
                    </Button>
                    {kakao ? (
                      <Button asChild className="bg-[#FFEB00] text-[#3C1E1E] hover:bg-[#FFEB00]/90">
                        <a href={kakao} target="_blank" rel="noreferrer">
                          카카오페이
                        </a>
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        onClick={async () => {
                          await navigator.clipboard.writeText(String(t.amount));
                          toast.success("금액을 복사했어요.");
                        }}
                      >
                        <Copy />
                        금액 복사
                      </Button>
                    )}
                  </div>
                )}
                {involved && (
                  <Button variant="ghost" size="sm" className="mt-2 w-full" onClick={() => markDone(t)}>
                    <Check />
                    {t.from === me.id ? "송금 완료" : "받았어요"}
                  </Button>
                )}
              </div>
            );
          })}
          <p className="text-xs text-ink-muted">받는 사람이 설정에서 토스 아이디·카카오페이 송금 코드를 등록하면 바로 송금 화면으로 이동해요.</p>
          <Button variant="soft" onClick={share}>
            정산 결과 공유
          </Button>
        </div>
      )}
    </BottomSheet>
  );
}
