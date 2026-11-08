import { translateServer as translateUI } from "@/lib/i18n/server";
import Link from "next/link";
import { ChevronLeft } from "@/components/icons";
import { TripForm } from "@/components/trip/trip-form";
import { Button } from "@/components/ui/button";
export const metadata = { title: "새 여행방" };
export default function NewTripPage() {
    return (<main className="mx-auto min-h-dvh max-w-lg px-4 pb-10 pt-safe">
      <header className="flex items-center gap-1 py-3">
        <Button asChild variant="ghost" size="icon" aria-label={translateUI("뒤로")}>
          <Link href="/trips">
            <ChevronLeft className="!size-6"/>
          </Link>
        </Button>
        <h1 className="text-lg font-bold">{translateUI("새 여행방")}</h1>
      </header>
      <div className="mt-2">
        <TripForm />
      </div>
    </main>);
}
