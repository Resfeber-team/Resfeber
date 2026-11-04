"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function JoinTripButton({ code }: { code: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const join = async () => {
    setLoading(true);
    const { data, error } = await createClient().rpc("join_trip", { code });
    if (error || !data) {
      setLoading(false);
      toast.error("합류하지 못했어요. 코드를 다시 확인해 주세요.");
      return;
    }
    toast.success("여행방에 합류했어요!");
    router.replace(`/trips/${data}/map`);
  };

  return (
    <Button size="lg" className="w-full" onClick={join} disabled={loading}>
      {loading ? "합류 중…" : "여행방 합류하기"}
    </Button>
  );
}
