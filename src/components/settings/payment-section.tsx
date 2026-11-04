"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useTrip } from "@/components/trip/trip-provider";
import { createClient } from "@/lib/supabase/client";

export function PaymentSection() {
  const { me } = useTrip();
  const [toss, setToss] = useState(me.toss_id ?? "");
  const [kakao, setKakao] = useState(me.kakaopay_code ?? "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const { error } = await createClient()
      .from("profiles")
      .update({ toss_id: toss.trim() || null, kakaopay_code: kakao.trim() || null })
      .eq("id", me.id);
    setSaving(false);
    if (error) return toast.error("저장하지 못했어요.");
    toast.success("송금 정보를 저장했어요.");
  };

  return (
    <Card className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-bold">정산 받을 송금 정보</p>
        <p className="text-xs text-ink-muted">친구가 정산할 때 바로 송금 화면으로 연결돼요.</p>
      </div>
      <div>
        <Label htmlFor="toss-id">토스 아이디 (toss.me/아이디)</Label>
        <Input id="toss-id" placeholder="예) resfeber" value={toss} onChange={(e) => setToss(e.target.value)} />
      </div>
      <div>
        <Label htmlFor="kakao-code">카카오페이 송금 코드 또는 링크</Label>
        <Input id="kakao-code" placeholder="https://qr.kakaopay.com/..." value={kakao} onChange={(e) => setKakao(e.target.value)} />
      </div>
      <Button variant="soft" onClick={save} disabled={saving}>
        저장
      </Button>
    </Card>
  );
}
