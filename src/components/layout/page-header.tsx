"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PageHeader({ title, back, right }: { title: React.ReactNode; back?: string; right?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-20 -mx-4 flex h-14 items-center gap-1 bg-background/95 px-2 backdrop-blur pt-safe">
      {back ? (
        <Button asChild variant="ghost" size="icon" aria-label="뒤로">
          <Link href={back}>
            <ChevronLeft className="!size-6" />
          </Link>
        </Button>
      ) : (
        <span className="w-2" />
      )}
      <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{title}</h1>
      {right}
    </header>
  );
}

export function TabPage({ children, withAction }: { children: React.ReactNode; withAction?: boolean }) {
  return <main className={cn("mx-auto min-h-dvh max-w-lg px-4", withAction ? "pb-44" : "pb-28")}>{children}</main>;
}
