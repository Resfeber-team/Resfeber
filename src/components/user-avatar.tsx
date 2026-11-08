"use client";
import { useTranslation } from "@/components/i18n/language-provider";
/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";
const PALETTE = ["#3730A3", "#6366F1", "#8E44AD", "#E74C3C", "#27AE60", "#F39C12", "#0EA5E9"];
export function colorForUser(id: string) {
    let h = 0;
    for (let i = 0; i < id.length; i++)
        h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return PALETTE[h % PALETTE.length];
}
export function UserAvatar({ id, name, src, size = 32, className, }: {
    id: string;
    name?: string | null;
    src?: string | null;
    size?: number;
    className?: string;
}) {
    const translateUI = useTranslation();
    const initial = (name ?? "?").trim().charAt(0).toUpperCase() || "?";
    if (src) {
        return (<img src={src} alt={translateUI(name ?? "")} width={size} height={size} referrerPolicy="no-referrer" className={cn("shrink-0 rounded-full object-cover ring-2 ring-white", className)} style={{ width: size, height: size }}/>);
    }
    return (<span className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white ring-2 ring-white", className)} style={{ width: size, height: size, backgroundColor: colorForUser(id), fontSize: size * 0.42 }} aria-label={translateUI(name ?? undefined)}>
      {translateUI(initial)}
    </span>);
}
