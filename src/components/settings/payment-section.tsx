"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useTrip } from "@/components/trip/trip-provider";
import { createClient } from "@/lib/supabase/client";
import { parsePaymentLink } from "@/lib/payment-links";
import { invalidate } from "@/hooks/use-live-query";
import { Camera, Copy, Check } from "@/components/icons";
export function PaymentSection() {
    const translateUI = useTranslation();
    const { me, trip, members } = useTrip();
    const profile = members.find(m => m.user_id === me.id)?.profile ?? me;
    const [toss, setToss] = useState(profile.toss_id ?? "");
    const [kakao, setKakao] = useState(profile.kakaopay_code ?? "");
    const [saving, setSaving] = useState(false);
    const [scanning, setScanning] = useState(false);
    const [provider, setProvider] = useState<"toss" | "kakao">("toss");
    const input = useRef<HTMLInputElement>(null);
    const put = (kind: "toss" | "kakao", value: string) => { const result = parsePaymentLink(kind, value); if (kind === "toss")
        setToss(result ?? "");
    else
        setKakao(result ?? ""); };
    const paste = async (kind: "toss" | "kakao") => { try {
        put(kind, await navigator.clipboard.readText());
        toast.success(translateUI("송금 링크를 가져왔어요."));
    }
    catch (e) {
        toast.error(translateUI(e instanceof Error && e.message.includes("송금") ? e.message : "클립보드를 읽을 수 없어요. 입력칸에 직접 붙여 넣어 주세요."));
    } };
    const scan = async (file: File) => { setScanning(true); try {
        const { readBarcodes } = await import("zxing-wasm/reader");
        const results = await readBarcodes(file, { formats: ["QRCode"], tryHarder: true });
        if (!results[0]?.text)
            throw new Error("QR 코드를 찾지 못했어요. 선명한 이미지를 골라 주세요.");
        put(provider, results[0].text);
        toast.success(translateUI("QR에서 송금 링크를 읽었어요."));
    }
    catch (e) {
        toast.error(translateUI(e instanceof Error ? e.message : "QR을 읽지 못했어요."));
    }
    finally {
        setScanning(false);
    } };
    const save = async () => { let tossId: string | null, kakaoCode: string | null; try {
        tossId = parsePaymentLink("toss", toss);
        kakaoCode = parsePaymentLink("kakao", kakao);
    }
    catch (e) {
        return toast.error(translateUI((e as Error).message));
    } setSaving(true); try {
        const { error } = await createClient().from("profiles").update({ toss_id: tossId, kakaopay_code: kakaoCode }).eq("id", me.id);
        if (error)
            throw error;
        setToss(tossId ?? "");
        setKakao(kakaoCode ?? "");
        invalidate(`members:${trip.id}`);
        toast.success(translateUI("내 송금 링크를 저장했어요."));
    }
    catch {
        toast.error(translateUI("저장하지 못했어요."));
    }
    finally {
        setSaving(false);
    } };
    return <Card className="space-y-4"><div><p className="font-bold">{translateUI("내 송금 링크")}</p><p className="mt-1 text-xs leading-relaxed text-ink-muted">{translateUI("송금 앱에서 내 QR · 송금 링크를 공유한 뒤 붙여 넣으세요. QR 스크린샷도 읽을 수 있어요.")}</p></div>{translateUI(([{ key: "toss", label: "토스", value: toss, set: setToss, placeholder: "toss.me/내아이디 또는 아이디" }, { key: "kakao", label: "카카오페이", value: kakao, set: setKakao, placeholder: "https://qr.kakaopay.com/..." }] as const).map(p => <div key={p.key}><Label htmlFor={`payment-${p.key}`}>{translateUI(p.label)}</Label><Input id={`payment-${p.key}`} value={p.value} onChange={e => p.set(e.target.value)} placeholder={translateUI(p.placeholder)}/><div className="mt-2 flex gap-2"><Button variant="soft" size="sm" onClick={() => paste(p.key)}><Copy />{translateUI("붙여넣기")}</Button><Button variant="outline" size="sm" disabled={scanning} onClick={() => { setProvider(p.key); input.current?.click(); }}><Camera />{translateUI(scanning && provider === p.key ? "읽는 중…" : "QR 사진")}</Button>{translateUI(p.value && <span className="flex items-center gap-1 text-xs text-success"><Check className="h-3 w-3"/>{translateUI("입력됨")}</span>)}</div></div>))}<input hidden ref={input} type="file" accept="image/*" onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) {
        if (file.size > 10 * 1024 * 1024)
            return toast.error(translateUI("10MB 이하의 QR 이미지를 골라 주세요."));
        scan(file);
    } }}/><Button className="w-full" onClick={save} disabled={saving || scanning}>{translateUI(saving ? "저장 중…" : "송금 링크 저장")}</Button></Card>;
}
