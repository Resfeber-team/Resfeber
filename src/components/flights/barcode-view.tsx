"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useState } from "react";
import { Barcode } from "@/components/icons";
import { BWIP_ID } from "@/lib/flight";
import { cn } from "@/lib/utils";
import type { BarcodeFormat } from "@/types/db";
function hash(s: string) {
    let h = 5381;
    for (let i = 0; i < s.length; i++)
        h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
}
const memo = new Map<string, string>();
/** 바코드를 PNG data URL 로 만든다. 오프라인에서도 보이도록 localStorage 에 캐시. */
async function renderBarcode(text: string, format: BarcodeFormat) {
    const key = `rf:barcode:${format}:${hash(text)}`;
    const hit = memo.get(key);
    if (hit)
        return hit;
    try {
        const cached = localStorage.getItem(key);
        if (cached) {
            memo.set(key, cached);
            return cached;
        }
    }
    catch {
        // 무시
    }
    const bwip = await import("bwip-js/browser");
    const canvas = document.createElement("canvas");
    const square = format !== "pdf417";
    bwip.toCanvas(canvas, {
        bcid: BWIP_ID[format],
        text,
        scale: square ? 6 : 3,
        paddingwidth: 0,
        paddingheight: 0,
        backgroundcolor: "FFFFFF",
    });
    const url = canvas.toDataURL("image/png");
    memo.set(key, url);
    try {
        localStorage.setItem(key, url);
    }
    catch {
        // 저장 공간 부족은 무시
    }
    return url;
}
/** 미리 만들어 두면 오프라인 전체 화면에서 바로 보인다 */
export function warmBarcode(text: string | null | undefined, format: BarcodeFormat | null | undefined) {
    if (!text || !format)
        return;
    renderBarcode(text, format).catch(() => undefined);
}
export function BarcodeView({ text, format, className }: {
    text: string;
    format: BarcodeFormat;
    className?: string;
}) {
    const translateUI = useTranslation();
    const [src, setSrc] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        let alive = true;
        setFailed(false);
        renderBarcode(text, format)
            .then((url) => alive && setSrc(url))
            .catch(() => alive && setFailed(true));
        return () => {
            alive = false;
        };
    }, [text, format]);
    if (failed) {
        return (<div className={cn("flex flex-col items-center justify-center gap-2 rounded-2xl bg-fill p-6 text-center text-sm text-ink-muted", className)}>
        <Barcode className="h-8 w-8"/>{translateUI("바코드를 그리지 못했어요. 인터넷에 연결된 상태에서 한 번 열어 주세요.")}</div>);
    }
    if (!src)
        return <div className={cn("animate-pulse rounded-xl bg-ink/[0.06]", format === "pdf417" ? "aspect-[3/1]" : "aspect-square", className)}/>;
    return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={translateUI("탑승권 바코드")} draggable={false} className={cn("block h-auto w-full select-none [image-rendering:pixelated]", className)}/>);
}
