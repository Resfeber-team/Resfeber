"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, Check, ExternalLink, Loader2, X } from "@/components/icons";
import { useTranslation } from "@/components/i18n/language-provider";
import { useTrip } from "@/components/trip/trip-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { invalidate } from "@/hooks/use-live-query";
import { openPaymentApp, parsePaymentLink, paymentStoreUrl } from "@/lib/payment-links";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Provider = "toss" | "kakao";

const PROVIDERS: { key: Provider; label: string; steps: string[]; placeholder: string }[] = [
  {
    key: "toss",
    label: "토스",
    steps: ["토스 앱이 열리면 전체 탭에서 '토스아이디'를 찾아요.", "내 링크(toss.me/…)를 복사해요.", "이 화면으로 돌아오면 자동으로 붙여 넣을 수 있어요."],
    placeholder: "toss.me/내아이디",
  },
  {
    key: "kakao",
    label: "카카오페이",
    steps: ["카카오페이가 열리면 송금 메뉴의 '송금코드'를 찾아요.", "송금코드 링크를 복사(공유 → 링크 복사)해요.", "이 화면으로 돌아오면 자동으로 붙여 넣을 수 있어요."],
    placeholder: "qr.kakaopay.com/…",
  },
];

export function PaymentSection() {
  const t = useTranslation();
  const { me, trip, members } = useTrip();
  const profile = members.find((m) => m.user_id === me.id)?.profile ?? me;
  const [connected, setConnected] = useState<Record<Provider, string | null>>({ toss: profile.toss_id ?? null, kakao: profile.kakaopay_code ?? null });
  const [active, setActive] = useState<Provider | null>(null);
  const [awaiting, setAwaiting] = useState<Provider | null>(null);
  // 다른 기기·화면에서 바뀐 등록 상태 반영
  useEffect(() => {
    setConnected({ toss: profile.toss_id ?? null, kakao: profile.kakaopay_code ?? null });
  }, [profile.toss_id, profile.kakaopay_code]);
  const [manual, setManual] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // 앱에서 돌아왔을 때 붙여넣기 단계 강조
  useEffect(() => {
    if (!awaiting) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") setActive(awaiting);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [awaiting]);

  const save = async (provider: Provider, raw: string | null) => {
    setBusy(true);
    try {
      const value = raw === null ? null : parsePaymentLink(provider, raw);
      if (raw !== null && !value) throw new Error("송금 링크를 확인해 주세요.");
      const column = provider === "toss" ? "toss_id" : "kakaopay_code";
      // 권한 문제로 0행이 바뀐 경우도 실패로 처리
      const { error } = await createClient().from("profiles").update({ [column]: value }).eq("id", me.id).select("id").single();
      if (error) throw error;
      setConnected((p) => ({ ...p, [provider]: value }));
      invalidate(`members:${trip.id}`);
      setActive(null);
      setAwaiting(null);
      setManual("");
      toast.success(t(value ? "송금 링크를 등록했어요." : "연결을 해제했어요."));
    } catch (e) {
      toast.error(t(e instanceof Error ? e.message : "저장하지 못했어요."));
    } finally {
      setBusy(false);
    }
  };

  const pasteFromClipboard = async (provider: Provider) => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) throw new Error();
      await save(provider, text);
    } catch {
      toast.error(t("복사한 링크를 찾지 못했어요. 아래 칸에 직접 붙여 넣어 주세요."));
    }
  };

  const scanQr = async (provider: Provider, file: File) => {
    setBusy(true);
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error("10MB 이하의 QR 이미지를 골라 주세요.");
      const { readBarcodes } = await import("zxing-wasm/reader");
      const results = await readBarcodes(file, { formats: ["QRCode"], tryHarder: true });
      const code = results[0]?.text;
      if (!code || !/^https?:\/\//i.test(code)) throw new Error("송금 앱에서 공유한 내 QR 이미지를 골라 주세요.");
      setBusy(false);
      await save(provider, code);
    } catch (e) {
      toast.error(t(e instanceof Error ? e.message : "QR을 읽지 못했어요."));
      setBusy(false);
    }
  };

  return (
    <Card id="payment" className="scroll-mt-20">
      <h2 className="font-semibold">{t("송금 앱")}</h2>
      <p className="mb-2 mt-1 text-xs leading-relaxed text-ink-muted">{t("등록해 두면 정산할 때 친구가 버튼 한 번으로 송금 화면을 열 수 있어요. 카카오페이 금액은 복사해서 붙여 넣어요.")}</p>
      <div className="divide-y divide-border">
        {PROVIDERS.map((p) => {
          const value = connected[p.key];
          const open = active === p.key;
          return (
            <div key={p.key} className="py-3">
              <div className="flex min-h-12 items-center gap-3">
                <span
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold",
                    p.key === "toss" ? "bg-[#0064ff] text-white" : "bg-[#ffeb00] text-[#191919]"
                  )}
                  aria-hidden
                >
                  {p.key === "toss" ? "toss" : "pay"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{t(p.label)}</p>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-ink-muted">
                    {value ? (
                      <>
                        <Check className="h-3 w-3 shrink-0 text-success" />
                        <span className="truncate">{p.key === "toss" ? `toss.me/${value}` : value.replace(/^https?:\/\//, "")}</span>
                      </>
                    ) : (
                      t("미등록")
                    )}
                  </p>
                </div>
                {value ? (
                  <button type="button" disabled={busy} onClick={() => save(p.key, null)} className="min-h-11 rounded-xl px-3 text-xs font-semibold text-ink-muted active:bg-fill">
                    {t("해제")}
                  </button>
                ) : (
                  <Button
                    size="sm"
                    variant={open ? "ghost" : "soft"}
                    disabled={busy}
                    onClick={() => {
                      setManual("");
                      setAwaiting(null);
                      setActive(open ? null : p.key);
                    }}
                  >
                    {open ? <X /> : null}
                    {t(open ? "닫기" : "등록")}
                  </Button>
                )}
              </div>

              {open && !value && (
                <div className="mt-2 rounded-2xl bg-fill p-3">
                  <ol className="mb-3 space-y-1 text-[12.5px] leading-relaxed text-ink-muted">
                    {p.steps.map((s, i) => (
                      <li key={s} className="flex gap-2">
                        <span className="mt-[1px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-bold text-ink">{i + 1}</span>
                        {t(s)}
                      </li>
                    ))}
                  </ol>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setAwaiting(p.key);
                        openPaymentApp(p.key);
                      }}
                    >
                      <ExternalLink />
                      {t("{0} 열기").replace("{0}", t(p.label))}
                    </Button>
                    <Button disabled={busy} onClick={() => pasteFromClipboard(p.key)} className={cn(awaiting === p.key && "ring-4 ring-primary/20")}>
                      {busy ? <Loader2 className="animate-spin" /> : null}
                      {t("복사한 링크 붙여넣기")}
                    </Button>
                  </div>
                  {awaiting === p.key && (
                    <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                      {t("앱이 열리지 않으면 설치한 뒤 다시 눌러 주세요.")}{" "}
                      <a href={paymentStoreUrl(p.key)} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary">
                        {t("앱 설치")}
                      </a>
                    </p>
                  )}
                  <div className="mt-2 flex gap-2">
                    <Input
                      aria-label={t("송금 링크 직접 입력")}
                      placeholder={p.placeholder}
                      value={manual}
                      onChange={(e) => setManual(e.target.value)}
                      className="h-11 bg-white text-sm"
                      autoCapitalize="none"
                      autoCorrect="off"
                    />
                    <Button size="sm" className="h-11" disabled={busy || !manual.trim()} onClick={() => save(p.key, manual)}>
                      {t("저장")}
                    </Button>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileInput.current?.click()}
                    className="mt-2 flex min-h-11 items-center gap-1.5 text-xs font-semibold text-ink-muted"
                  >
                    <Camera className="h-4 w-4" />
                    {t("송금 QR 이미지로 등록")}
                  </button>
                  <input
                    ref={fileInput}
                    type="file"
                    hidden
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) void scanQr(p.key, file);
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
