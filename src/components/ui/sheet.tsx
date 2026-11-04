"use client";

import * as React from "react";
import { Drawer } from "vaul";
import { cn } from "@/lib/utils";

type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: string;
  children: React.ReactNode;
  className?: string;
  modal?: boolean;
  snapPoints?: (number | string)[];
};

export function BottomSheet({ open, onOpenChange, title, description, children, className, modal = true }: SheetProps) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} modal={modal} repositionInputs={false}>
      <Drawer.Portal>
        {modal && <Drawer.Overlay className="fixed inset-0 z-40 bg-black/30" />}
        <Drawer.Content
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-2xl bg-white outline-none",
            className
          )}
        >
          <div className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-light" />
          <div className="px-5 pt-3">
            <Drawer.Title className={cn("text-lg font-bold", !title && "sr-only")}>{title ?? "시트"}</Drawer.Title>
            <Drawer.Description className={cn("text-sm text-ink-muted", !description && "sr-only")}>
              {description ?? "상세 정보"}
            </Drawer.Description>
          </div>
          <div className="flex-1 overflow-y-auto px-5 pb-8 pt-3 pb-safe">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
