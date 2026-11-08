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
    const key = (k: string, label: React.ReactNode, aria?: string, extra?: string) => (<button key={k} type="button" aria-label={translateUI(aria ?? k)} disabled={disabled} onClick={() => {
            if (held.current) {
                held.current = false;
                return;
            }
            onKey(k);
        }} onPointerDown={k === "back"
            ? () => {
                held.current = false;
                holdTimer.current = setTimeout(() => {
                    held.current = true;
                    onKey("clear");
                    navigator.vibrate?.(10);
                }, 450);
            }
            : undefined} onPointerUp={k === "back" ? () => holdTimer.current && clearTimeout(holdTimer.current) : undefined} onPointerLeave={k === "back" ? () => holdTimer.current && clearTimeout(holdTimer.current) : undefined} className={cn("flex h-14 select-none items-center justify-center rounded-2xl text-[24px] font-semibold tabular text-ink transition-[background-color,transform] duration-100 active:scale-[0.96] active:bg-ink/[0.08] disabled:opacity-40 [-webkit-tap-highlight-color:transparent]", extra)}>
      {translateUI(label)}
    </button>);
    return (<div className="grid grid-cols-3 gap-1" role="group" aria-label={translateUI("금액 키패드")}>
      {translateUI(KEYS.map((k) => key(k, k)))}
      {translateUI(decimals > 0 ? key(".", ".", "소수점") : key("000", "000", "000", "text-[19px]"))}
      {translateUI(key("0", "0"))}
      {translateUI(key("back", <Backspace className="h-7 w-7"/>, "지우기 (길게 누르면 전체 지우기)"))}
    </div>);
}
export const AmountKeypad = memo(KeypadImpl);
