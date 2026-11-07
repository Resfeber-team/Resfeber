"use client";

import * as React from "react";
import { Drawer } from "vaul";
import { X } from "@/components/icons";
import { cn } from "@/lib/utils";

type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: string;
  children: React.ReactNode;
  /** 하단 고정 영역 (저장 버튼 등). 키보드가 올라와도 항상 보인다. */
  footer?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  modal?: boolean;
  /** 상단 헤더 오른쪽 영역 */
  headerRight?: React.ReactNode;
  hideClose?: boolean;
  snapPoints?: (number | string)[];
  activeSnapPoint?: number | string | null;
  setActiveSnapPoint?: (snap: number | string | null) => void;
  dark?: boolean;
};

/** iOS 키보드가 올라왔을 때 실제로 보이는 영역 (visual viewport) */
function useKeyboardViewport(active: boolean) {
  const [vp, setVp] = React.useState<{ inset: number; height: number } | null>(null);
  React.useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!active || !vv) return;
    const update = () => {
      const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setVp(inset > 0 ? { inset, height: vv.height } : null);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      setVp(null);
    };
  }, [active]);
  return vp;
}

/**
 * 시트가 닫힌 뒤 body 에 남는 pointer-events:none 정리.
 * 시트가 연달아 열리고 닫히면(예: 장소 추가 → 마커 상세) 이전 값이 복원되며
 * 지도 등 화면 전체가 터치를 받지 못하는 문제가 생긴다.
 */
function releaseBodyLock() {
  if (typeof document === "undefined") return;
  window.setTimeout(() => {
    const anyOpen = document.querySelector('[role="dialog"][data-state="open"], [vaul-drawer][data-state="open"]');
    if (!anyOpen) {
      document.body.style.pointerEvents = "";
      document.documentElement.style.pointerEvents = "";
    }
    // iOS 키보드로 밀린 스크롤 원위치
    if (!anyOpen && window.scrollY !== 0 && document.documentElement.dataset.lockScroll === "true") window.scrollTo(0, 0);
  }, 420);
}

export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  bodyClassName,
  modal = true,
  headerRight,
  hideClose,
  snapPoints,
  activeSnapPoint,
  setActiveSnapPoint,
  dark,
}: SheetProps) {
  const vp = useKeyboardViewport(open);
  const wasOpen = React.useRef(open);
  React.useEffect(() => {
    if (wasOpen.current && !open) releaseBodyLock();
    wasOpen.current = open;
  }, [open]);
  React.useEffect(() => () => releaseBodyLock(), []);
  const keyboard = vp?.inset ?? 0;
  const snapProps = snapPoints ? { snapPoints, activeSnapPoint, setActiveSnapPoint, fadeFromIndex: snapPoints.length - 1 } : {};

  return (
    <Drawer.Root
      open={open}
      onOpenChange={onOpenChange}
      modal={modal}
      repositionInputs={false}
      noBodyStyles
      {...(snapProps as object)}
    >
      <Drawer.Portal>
        {modal && <Drawer.Overlay className="fixed inset-0 z-40 bg-[rgba(10,12,24,0.38)] backdrop-blur-[2px]" />}
        <Drawer.Content
          style={{ bottom: keyboard, maxHeight: vp ? `calc(${vp.height}px - max(env(safe-area-inset-top), 12px))` : undefined }}
          className={cn(
            "fixed inset-x-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[28px] outline-none transition-[bottom] duration-200",
            dark ? "bg-night-card text-white" : "bg-white shadow-[0_-8px_40px_-12px_rgba(15,18,34,0.25)]",
            snapPoints && "h-full max-h-[96dvh]",
            className
          )}
          aria-describedby={undefined}
        >
          <div className={cn("mx-auto mt-2.5 h-[5px] w-10 shrink-0 rounded-full", dark ? "bg-white/20" : "bg-ink/10")} />
          <div className={cn("flex items-start gap-3 px-5 pt-3", !title && !headerRight && hideClose && "pt-0")}>
            <div className="min-w-0 flex-1">
              <Drawer.Title className={cn("text-[19px] font-bold tracking-tight", !title && "sr-only")}>{title ?? "시트"}</Drawer.Title>
              <Drawer.Description className={cn("mt-0.5 text-sm", dark ? "text-white/60" : "text-ink-muted", !description && "sr-only")}>
                {description ?? "상세 정보"}
              </Drawer.Description>
            </div>
            {headerRight}
            {!hideClose && (
              <Drawer.Close
                aria-label="닫기"
                className={cn(
                  "-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90",
                  dark ? "bg-white/10 text-white/80" : "bg-fill text-ink-muted"
                )}
              >
                <X className="h-[18px] w-[18px]" />
              </Drawer.Close>
            )}
          </div>
          <div
            data-vaul-no-drag={snapPoints ? undefined : ""}
            className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-4", !footer && "pb-[max(1.5rem,env(safe-area-inset-bottom))]", bodyClassName)}
          >
            {children}
          </div>
          {footer && (
            <div
              className={cn(
                "shrink-0 border-t px-5 pt-3",
                keyboard ? "pb-3" : "pb-[max(0.75rem,env(safe-area-inset-bottom))]",
                dark ? "border-white/10" : "border-border/70 bg-white"
              )}
            >
              {footer}
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
