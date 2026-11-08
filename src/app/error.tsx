"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect } from "react";
import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
export default function RootError({ error, reset }: {
    error: Error & {
        digest?: string;
    };
    reset: () => void;
}) {
    const translateUI = useTranslation();
    useEffect(() => {
        console.error(error);
    }, [error]);
    return (<main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-safe">
      <div className="flex flex-1 flex-col justify-center gap-5">
        <BrandMark className="h-10 w-10"/>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{translateUI("화면을 열지 못했어요")}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{translateUI("일시적인 문제일 수 있어요. 다시 시도해도 같으면 잠시 후에 열어 주세요. 입력하던 내용은 서버에 저장된 것만 남아 있어요.")}</p>
        </div>
      </div>
      <div className="flex flex-col gap-2 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        <Button size="lg" onClick={reset}>{translateUI("다시 시도")}</Button>
        <Button asChild size="lg" variant="ghost">
          <Link href="/trips">{translateUI("내 여행 목록으로")}</Link>
        </Button>
      </div>
    </main>);
}
