import { translateServer as translateUI } from "@/lib/i18n/server";
import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
export const metadata = { title: "페이지를 찾을 수 없어요" };
export default function NotFound() {
    return (<main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-safe">
      <div className="flex flex-1 flex-col justify-center gap-5">
        <BrandMark className="h-10 w-10"/>
        <div>
          <p className="text-sm font-semibold text-ink-subtle tabular">404</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{translateUI("찾는 페이지가 없어요")}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{translateUI("주소가 바뀌었거나, 여행방이 삭제됐거나, 더 이상 멤버가 아닐 수 있어요. 초대 링크를 다시 받아 보세요.")}</p>
        </div>
      </div>
      <div className="pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        <Button asChild size="lg" className="w-full">
          <Link href="/trips">{translateUI("내 여행 목록으로")}</Link>
        </Button>
      </div>
    </main>);
}
