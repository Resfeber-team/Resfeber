"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
/** 여행방 안의 화면 오류. 탭바는 레이아웃에 남아 있으므로 다른 탭으로 이동할 수 있다. */
export default function TripError({ error, reset }: {
    error: Error & {
        digest?: string;
    };
    reset: () => void;
}) {
    const translateUI = useTranslation();
    useEffect(() => {
        console.error(error);
    }, [error]);
    return (<main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6 pb-nav pt-safe">
      <h1 className="text-xl font-bold tracking-tight">{translateUI("이 화면을 불러오지 못했어요")}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{translateUI("연결이 불안정하거나 일시적인 문제예요. 아래 탭으로 다른 화면은 계속 쓸 수 있어요.")}</p>
      <div className="mt-6 flex gap-2">
        <Button className="flex-1" onClick={reset}>{translateUI("다시 시도")}</Button>
        <Button asChild variant="outline" className="flex-1">
          <Link href="/trips">{translateUI("여행 목록")}</Link>
        </Button>
      </div>
    </main>);
}
