"use client";
import { useTranslation } from "@/components/i18n/language-provider";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import { BottomSheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Camera, Loader2 } from "@/components/icons";
import { useAssistantAvailable } from "@/hooks/use-assistant";
import { useTrip } from "@/components/trip/trip-provider";
import { compressImage } from "@/lib/image";
import type { ExpensePreset } from "@/components/expenses/expense-sheet";
import type { ReceiptItem, ExpenseCategory } from "@/types/db";
export function ReceiptScanner({ onResult }: {
    onResult: (preset: ExpensePreset) => void;
}) {
    const translateUI = useTranslation();
    const { trip } = useTrip();
    const available = useAssistantAvailable();
    const input = useRef<HTMLInputElement>(null);
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const controller = useRef<AbortController | null>(null);
    useEffect(() => {
        if (!file) {
            setPreview(null);
            return;
        }
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);
    useEffect(() => () => controller.current?.abort(), []);
    const close = () => {
        controller.current?.abort();
        setBusy(false);
        setFile(null);
        setError(null);
    };
    const scan = async (image: File) => {
        controller.current?.abort();
        const abort = new AbortController();
        controller.current = abort;
        setBusy(true);
        setError(null);
        try {
            const blob = await compressImage(image, 1600, 0.82);
            if (abort.signal.aborted)
                return;
            const form = new FormData();
            form.set("image", blob, "receipt.jpg");
            form.set("currency", trip.currency);
            form.set("tripId", trip.id);
            const response = await fetch("/api/receipt", {
                method: "POST",
                body: form,
                signal: abort.signal,
            });
            const data = (await response.json()) as {
                error?: string;
                total: number;
                merchant: string | null;
                currency: string;
                date: string | null;
                category: ExpenseCategory;
                items: ReceiptItem[];
            };
            if (!response.ok)
                throw new Error(data.error || "영수증을 읽지 못했어요.");
            if (abort.signal.aborted)
                return;
            close();
            onResult({
                amount: data.total,
                description: data.merchant ?? "",
                merchant: data.merchant,
                currency: data.currency,
                date: data.date,
                category: data.category,
                items: data.items,
            });
        }
        catch (e) {
            if (!abort.signal.aborted)
                setError(e instanceof Error ? e.message : "사진을 다시 선택해 주세요.");
        }
        finally {
            if (controller.current === abort) {
                controller.current = null;
                setBusy(false);
            }
        }
    };
    if (!available)
        return null;
    return (<>
      <Button variant="outline" onClick={() => input.current?.click()}>
        <Camera />{translateUI("영수증 스캔")}</Button>
      <input type="file" hidden ref={input} accept="image/*" onChange={(e) => {
            const selected = e.target.files?.[0];
            e.target.value = "";
            if (selected) {
                setFile(selected);
                scan(selected);
            }
        }}/>
      <BottomSheet open={!!file} onOpenChange={(v) => {
            if (!v)
                close();
        }} title={translateUI("영수증 읽기")} description={translateUI("금액과 항목을 읽은 뒤 직접 확인할 수 있어요.")}>
        <div className="space-y-4">
          {translateUI(preview && (<div className="relative overflow-hidden rounded-xl bg-fill">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt={translateUI("선택한 영수증")} className="max-h-72 w-full object-contain"/>
              {translateUI(busy && (<div role="status" className="absolute inset-0 flex items-center justify-center gap-2 bg-white/85 text-sm font-semibold">
                  <Loader2 className="h-5 w-5 animate-spin"/>{translateUI("영수증을 읽고 있어요")}</div>))}
            </div>))}
          {translateUI(error && (<p role="alert" className="text-sm text-danger">
              {translateUI(error)}
            </p>))}
          {translateUI(!busy && file && <Button onClick={() => scan(file)}>{translateUI("다시 읽기")}</Button>)}
          <Button variant="ghost" onClick={close}>{translateUI("취소")}</Button>
        </div>
      </BottomSheet>
    </>);
}
