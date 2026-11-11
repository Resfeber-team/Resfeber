"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { memo, useEffect, useRef } from "react";
import { Backspace } from "@/components/icons";
import { cn } from "@/lib/utils";
const MAX_INT_DIGITS = 11;
/** 키 입력을 금액 문자열에 반영 (소수 자릿수·최대 길이 제한) */
export function applyKey(value: string, key: string, decimals: number): string {
    if (key === "clear")
        return "";
    if (key === "back")
        return value.slice(0, -1);
    if (key === ".") {
        if (decimals === 0 || value.includes("."))
            return value;
        return (value || "0") + ".";
    }
    const [int, frac] = value.split(".");
    if (frac != null) {
        if (frac.length + key.length > decimals)
            return value;
        return value + key;
    }
    if (/^0+$/.test(key) && (int === "" || int === "0"))
        return int === "" && key === "0" ? "0" : value;
    const next = (int === "0" ? "" : int) + key;
    return next.length > MAX_INT_DIGITS ? value : next;
}
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
function KeypadImpl({ decimals, onKey, disabled }: {
    decimals: number;
    onKey: (k: string) => void;
    disabled?: boolean;
}) {
    const translateUI = useTranslation();
    const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const held = useRef(false);
    // 데스크톱: 실제 키보드로도 입력 (텍스트 입력 중이 아닐 때만)
    useEffect(() => {
        if (disabled)
            return;
        const onDown = (e: KeyboardEvent) => {
            const t = e.target as HTMLElement | null;
            if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable))
                return;
            if (e.metaKey || e.ctrlKey || e.altKey)
                return;
            if (/^[0-9]$/.test(e.key))
                onKey(e.key);
            else if (e.key === "." || e.key === ",")
                onKey(".");
            else if (e.key === "Backspace")
                onKey("back");
            else if (e.key === "Escape")
                return;
            else
                return;
            e.preventDefault();
        };
        window.addEventListener("keydown", onDown);
        return () => window.removeEventListener("keydown", onDown);
    }, [onKey, disabled]);
    // 터치: 손가락을 뗄 때 바로 입력한다. 스크롤 영역 안에서 click 이 취소되거나
    // 빠른 연타가 두 번 탭(확대)으로 묶여 입력이 빠지는 문제를 피한다.
    const touch = useRef<{ id: number; x: number; y: number } | null>(null);
    const fromTouch = useRef(false);
    const clearHold = () => {
        if (holdTimer.current)
            clearTimeout(holdTimer.current);
        holdTimer.current = null;
    };
    const press = (k: string) => {
        if (k === "back" && held.current) {
            held.current = false;
            return;
        }
        onKey(k);
    };
    const key = (k: string, label: React.ReactNode, aria?: string, extra?: string) => (<button key={k} type="button" aria-label={translateUI(aria ?? k)} disabled={disabled} onPointerDown={(e) => {
            fromTouch.current = false;
            if (e.pointerType !== "mouse")
                touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            if (k === "back") {
                held.current = false;
                clearHold();
                holdTimer.current = setTimeout(() => {
                    held.current = true;
                    onKey("clear");
                    navigator.vibrate?.(10);
                }, 450);
            }
        }} onPointerUp={(e) => {
            if (k === "back")
                clearHold();
            const t = touch.current;
            touch.current = null;
            if (!t || t.id !== e.pointerId || disabled)
                return;
            if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 12)
                return;
            fromTouch.current = true;
            press(k);
        }} onPointerCancel={() => {
            touch.current = null;
            clearHold();
        }} onPointerLeave={k === "back" ? clearHold : undefined} onClick={() => {
            // 터치로 이미 입력했으면 뒤따르는 click 은 무시 (마우스·키보드는 click 으로 입력)
            if (fromTouch.current) {
                fromTouch.current = false;
                return;
            }
            press(k);
        }} className={cn("flex h-[clamp(44px,6.4dvh,54px)] touch-manipulation select-none items-center justify-center rounded-2xl text-[24px] font-semibold tabular text-ink transition-[background-color,transform] duration-100 active:scale-[0.96] active:bg-ink/[0.08] disabled:opacity-40 [-webkit-tap-highlight-color:transparent]", extra)}>
      {translateUI(label)}
    </button>);
    return (<div data-vaul-no-drag="" className="grid grid-cols-3 gap-1" role="group" aria-label={translateUI("금액 키패드")}>
      {translateUI(KEYS.map((k) => key(k, k)))}
      {translateUI(decimals > 0 ? key(".", ".", "소수점") : key("000", "000", "000", "text-[19px]"))}
      {translateUI(key("0", "0"))}
      {translateUI(key("back", <Backspace className="h-7 w-7"/>, "지우기 (길게 누르면 전체 지우기)"))}
    </div>);
}
export const AmountKeypad = memo(KeypadImpl);
