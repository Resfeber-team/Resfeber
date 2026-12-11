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
import { TOSS_BANKS, formatPhone, maskAccount, normalizeAccount, normalizePhone, openPaymentApp, parsePaymentLink, paymentStoreUrl } from "@/lib/payment-links";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Provider = "toss" | "kakao" | "fx" | "kbfx";

const KAKAO_STEPS = [
  "카카오톡이 열리면 아래 '더보기(…)' 탭으로 가요.",
  "맨 위 '코드스캔'을 누르고, 아래쪽 '송금코드'를 눌러요.",
  "'링크 복사'를 누른 뒤 이 화면으로 돌아와 붙여 넣어요.",
];

function Logo({ provider }: { provider: Provider }) {
  return (
    <span
      className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold", provider === "kakao" ? "bg-[#ffeb00] text-[#191919]" : provider === "kbfx" ? "bg-[#ffbc00] text-[#3e3a39]" : "bg-[#0064ff] text-white")}
      aria-hidden
    >
      {provider === "toss" ? "toss" : provider === "fx" ? "¥$" : provider === "kbfx" ? "KB" : "pay"}
    </span>
  );
}

export function PaymentSection() {
  const t = useTranslation();
  const { me, trip, members } = useTrip();
  const profile = members.find((m) => m.user_id === me.id)?.profile ?? me;
  const [toss, setToss] = useState({ bank: profile.toss_bank ?? null, account: profile.toss_account ?? null });
  const [kakao, setKakao] = useState(profile.kakaopay_code ?? null);
  const [fxPhone, setFxPhone] = useState(profile.tossbank_fx_phone ?? null);
  const [kbFx, setKbFx] = useState(profile.kb_fx_account ?? null);
  const legacyTossId = profile.toss_id && !toss.account ? profile.toss_id : null;
  // 다른 기기·화면에서 바뀐 등록 상태 반영
  useEffect(() => setToss({ bank: profile.toss_bank ?? null, account: profile.toss_account ?? null }), [profile.toss_bank, profile.toss_account]);
  useEffect(() => setKakao(profile.kakaopay_code ?? null), [profile.kakaopay_code]);
  useEffect(() => setFxPhone(profile.tossbank_fx_phone ?? null), [profile.tossbank_fx_phone]);
  useEffect(() => setKbFx(profile.kb_fx_account ?? null), [profile.kb_fx_account]);

  const [active, setActive] = useState<Provider | null>(null);
  const [busy, setBusy] = useState(false);

  const update = async (patch: Record<string, string | null>, done: string) => {
    setBusy(true);
    try {
      // 권한 문제로 0행이 바뀐 경우도 실패로 처리
      const { error } = await createClient().from("profiles").update(patch).eq("id", me.id).select("id").single();
      if (error) throw error;
      invalidate(`members:${trip.id}`);
      setActive(null);
      toast.success(t(done));
      return true;
    } catch (e) {
      toast.error(t(e instanceof Error && e.message ? e.message : "저장하지 못했어요."));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card id="payment" className="scroll-mt-20">
      <h2 className="font-semibold">{t("송금 앱")}</h2>
      <p className="mb-2 mt-1 text-xs leading-relaxed text-ink-muted">{t("등록해 두면 정산할 때 친구가 버튼 한 번으로 송금 화면을 열 수 있어요. 함께 여행하는 멤버에게만 보여요.")}</p>
      <div className="divide-y divide-border">
        {/* 토스: 계좌 등록 → 금액까지 채워진 송금 화면 */}
        <div className="py-3">
          <Row
            provider="toss"
            label={t("토스")}
            status={toss.account ? `${toss.bank} ${maskAccount(toss.account)}` : legacyTossId ? t("다시 등록이 필요해요") : null}
            warn={Boolean(legacyTossId)}
            open={active === "toss"}
            busy={busy}
            onToggle={() => setActive(active === "toss" ? null : "toss")}
            onRemove={toss.account ? () => update({ toss_bank: null, toss_account: null, toss_id: null }, "연결을 해제했어요.").then((ok) => ok && setToss({ bank: null, account: null })) : undefined}
          />
          {legacyTossId && active !== "toss" && (
            <p className="mt-1 text-xs leading-relaxed text-warning">{t("토스아이디(toss.me) 서비스가 종료돼 예전 링크로는 송금 화면이 열리지 않아요. 계좌로 다시 등록해 주세요.")}</p>
          )}
          {active === "toss" && (
            <TossForm
              busy={busy}
              initial={toss}
              onSave={async (bank, account) => {
                const ok = await update({ toss_bank: bank, toss_account: account, toss_id: null }, "토스 송금 계좌를 등록했어요.");
                if (ok) setToss({ bank, account });
              }}
            />
          )}
        </div>

        {/* 토스뱅크 외화통장: 휴대폰 번호로 엔화 등 외화 받기 */}
        <div className="py-3">
          <Row
            provider="fx"
            label={t("토스뱅크 외화통장")}
            status={fxPhone ? formatPhone(fxPhone) : null}
            open={active === "fx"}
            busy={busy}
            onToggle={() => setActive(active === "fx" ? null : "fx")}
            onRemove={fxPhone ? () => update({ tossbank_fx_phone: null }, "연결을 해제했어요.").then((ok) => ok && setFxPhone(null)) : undefined}
          />
          {active === "fx" && (
            <FxForm
              busy={busy}
              initial={fxPhone}
              onSave={async (phone) => {
                const ok = await update({ tossbank_fx_phone: phone }, "외화 받을 번호를 등록했어요.");
                if (ok) setFxPhone(phone);
              }}
            />
          )}
        </div>

        {/* KB국민은행 외화통장: 계좌번호로 엔화 등 외화 받기 */}
        <div className="py-3">
          <Row
            provider="kbfx"
            label={t("KB국민은행 외화통장")}
            status={kbFx ? `KB ${maskAccount(kbFx)}` : null}
            open={active === "kbfx"}
            busy={busy}
            onToggle={() => setActive(active === "kbfx" ? null : "kbfx")}
            onRemove={kbFx ? () => update({ kb_fx_account: null }, "연결을 해제했어요.").then((ok) => ok && setKbFx(null)) : undefined}
          />
          {active === "kbfx" && (
            <KbFxForm
              busy={busy}
              initial={kbFx}
              onSave={async (account) => {
                const ok = await update({ kb_fx_account: account }, "외화 받을 KB 계좌를 등록했어요.");
                if (ok) setKbFx(account);
              }}
            />
          )}
        </div>

        {/* 카카오페이: 송금코드 링크 */}
        <div className="py-3">
          <Row
            provider="kakao"
            label={t("카카오페이")}
            status={kakao ? kakao.replace(/^https?:\/\//, "") : null}
            open={active === "kakao"}
            busy={busy}
            onToggle={() => setActive(active === "kakao" ? null : "kakao")}
            onRemove={kakao ? () => update({ kakaopay_code: null }, "연결을 해제했어요.").then((ok) => ok && setKakao(null)) : undefined}
          />
          {active === "kakao" && (
            <KakaoForm
              busy={busy}
              setBusy={setBusy}
              onSave={async (raw) => {
                let value: string | null;
                try {
                  value = parsePaymentLink("kakao", raw);
                } catch (e) {
                  toast.error(t(e instanceof Error ? e.message : "송금 링크를 확인해 주세요."));
                  return;
                }
                if (!value) return void toast.error(t("송금 링크를 확인해 주세요."));
                const ok = await update({ kakaopay_code: value }, "카카오페이 송금코드를 등록했어요.");
                if (ok) setKakao(value);
              }}
            />
          )}
        </div>
      </div>
    </Card>
  );
}

function Row({ provider, label, status, warn, open, busy, onToggle, onRemove }: { provider: Provider; label: string; status: string | null; warn?: boolean; open: boolean; busy: boolean; onToggle: () => void; onRemove?: () => void }) {
  const t = useTranslation();
  return (
    <div className="flex min-h-12 items-center gap-3">
      <Logo provider={provider} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{label}</p>
        <p className={cn("mt-0.5 flex items-center gap-1 truncate text-xs", warn ? "text-warning" : "text-ink-muted")}>
          {status && !warn && <Check className="h-3 w-3 shrink-0 text-success" />}
          <span className="truncate">{status ?? t("미등록")}</span>
        </p>
      </div>
      {onRemove && !open && (
        <button type="button" disabled={busy} onClick={onRemove} className="min-h-11 rounded-xl px-3 text-xs font-semibold text-ink-muted active:bg-fill">
          {t("해제")}
        </button>
      )}
      <Button size="sm" variant={open ? "ghost" : "soft"} disabled={busy} onClick={onToggle}>
        {open ? <X /> : null}
        {t(open ? "닫기" : onRemove ? "변경" : "등록")}
      </Button>
    </div>
  );
}

function TossForm({ busy, initial, onSave }: { busy: boolean; initial: { bank: string | null; account: string | null }; onSave: (bank: string, account: string) => void }) {
  const t = useTranslation();
  const [bank, setBank] = useState<string>(initial.bank ?? "");
  const [account, setAccount] = useState(initial.account ?? "");
  const digits = normalizeAccount(account);
  return (
    <div className="mt-2 rounded-2xl bg-fill p-3">
      <p className="text-[12.5px] leading-relaxed text-ink-muted">{t("돈을 받을 계좌를 등록하면, 친구가 토스로 보낼 때 은행·계좌·금액이 모두 채워진 송금 화면이 바로 열려요. 아이디를 찾을 필요가 없어요.")}</p>
      <p className="mb-1.5 mt-3 text-xs font-semibold text-ink">{t("은행")}</p>
      <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={t("은행")}>
        {TOSS_BANKS.map((b) => (
          <button
            key={b}
            type="button"
            role="radio"
            aria-checked={bank === b}
            onClick={() => setBank(b)}
            className={cn("h-10 truncate rounded-lg px-1 text-xs font-semibold active:scale-95", bank === b ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-border/70")}
          >
            {t(b)}
          </button>
        ))}
      </div>
      <label className="mb-1.5 mt-3 block text-xs font-semibold text-ink" htmlFor="toss-account">
        {t("계좌번호")}
      </label>
      <Input
        id="toss-account"
        inputMode="numeric"
        autoComplete="off"
        placeholder={t("'-' 없이 숫자만")}
        value={account}
        onChange={(e) => setAccount(e.target.value.replace(/[^0-9-]/g, "").slice(0, 24))}
        className="h-11 bg-white text-base tabular"
      />
      {account && !digits && <p className="mt-1 text-xs text-danger">{t("계좌번호는 숫자 6~20자리예요.")}</p>}
      <Button className="mt-3 w-full" disabled={busy || !bank || !digits} onClick={() => digits && onSave(bank, digits)}>
        {busy ? <Loader2 className="animate-spin" /> : null}
        {t("토스 송금 계좌 저장")}
      </Button>
    </div>
  );
}

function FxForm({ busy, initial, onSave }: { busy: boolean; initial: string | null; onSave: (phone: string) => void }) {
  const t = useTranslation();
  const [phone, setPhone] = useState(initial ? formatPhone(initial) : "");
  const digits = normalizePhone(phone);
  return (
    <div className="mt-2 rounded-2xl bg-fill p-3">
      <p className="text-[12.5px] leading-relaxed text-ink-muted">{t("토스뱅크 외화통장이 있으면 친구가 정산할 때 엔화 같은 외화로 바로 보낼 수 있어요. 토스뱅크 외화통장끼리는 휴대폰 번호로 수수료 없이 보내져요.")}</p>
      <label className="mb-1.5 mt-3 block text-xs font-semibold text-ink" htmlFor="fx-phone">
        {t("토스에 등록된 휴대폰 번호")}
      </label>
      <Input
        id="fx-phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="010-0000-0000"
        value={phone}
        onChange={(e) => setPhone(e.target.value.replace(/[^0-9-]/g, "").slice(0, 13))}
        className="h-11 bg-white text-base tabular"
      />
      {phone && !digits && <p className="mt-1 text-xs text-danger">{t("휴대폰 번호를 확인해 주세요.")}</p>}
      <p className="mt-2 text-[11.5px] leading-relaxed text-ink-subtle">{t("같은 여행 멤버에게만 보여요.")}</p>
      <Button className="mt-3 w-full" disabled={busy || !digits} onClick={() => digits && onSave(digits)}>
        {busy ? <Loader2 className="animate-spin" /> : null}
        {t("외화 받을 번호 저장")}
      </Button>
    </div>
  );
}

function KbFxForm({ busy, initial, onSave }: { busy: boolean; initial: string | null; onSave: (account: string) => void }) {
  const t = useTranslation();
  const [account, setAccount] = useState(initial ?? "");
  const digits = normalizeAccount(account);
  return (
    <div className="mt-2 rounded-2xl bg-fill p-3">
      <p className="text-[12.5px] leading-relaxed text-ink-muted">{t("KB국민은행 외화통장 계좌를 등록하면 친구가 정산할 때 KB스타뱅킹에서 엔화 같은 외화로 바로 보낼 수 있어요.")}</p>
      <label className="mb-1.5 mt-3 block text-xs font-semibold text-ink" htmlFor="kb-fx-account">
        {t("외화통장 계좌번호")}
      </label>
      <Input
        id="kb-fx-account"
        inputMode="numeric"
        autoComplete="off"
        placeholder={t("'-' 없이 숫자만")}
        value={account}
        onChange={(e) => setAccount(e.target.value.replace(/[^0-9-]/g, "").slice(0, 24))}
        className="h-11 bg-white text-base tabular"
      />
      {account && !digits && <p className="mt-1 text-xs text-danger">{t("계좌번호는 숫자 6~20자리예요.")}</p>}
      <p className="mt-2 text-[11.5px] leading-relaxed text-ink-subtle">{t("같은 여행 멤버에게만 보여요.")}</p>
      <Button className="mt-3 w-full" disabled={busy || !digits} onClick={() => digits && onSave(digits)}>
        {busy ? <Loader2 className="animate-spin" /> : null}
        {t("외화 받을 계좌 저장")}
      </Button>
    </div>
  );
}

function KakaoForm({ busy, setBusy, onSave }: { busy: boolean; setBusy: (v: boolean) => void; onSave: (raw: string) => Promise<void> }) {
  const t = useTranslation();
  const [manual, setManual] = useState("");
  const [awaiting, setAwaiting] = useState(false);
  const [returned, setReturned] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // 카카오톡에서 돌아오면 붙여넣기 버튼을 강조
  useEffect(() => {
    if (!awaiting) return;
    const onVisible = () => document.visibilityState === "visible" && setReturned(true);
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [awaiting]);

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) throw new Error();
      await onSave(text);
    } catch {
      toast.error(t("복사한 링크를 찾지 못했어요. 아래 칸에 직접 붙여 넣어 주세요."));
    }
  };

  const scanQr = async (file: File) => {
    setBusy(true);
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error("10MB 이하의 QR 이미지를 골라 주세요.");
      const { readBarcodes } = await import("zxing-wasm/reader");
      const results = await readBarcodes(file, { formats: ["QRCode"], tryHarder: true });
      const code = results[0]?.text;
      if (!code || !/^https?:\/\//i.test(code)) throw new Error("카카오페이 송금코드 QR 이미지를 골라 주세요.");
      setBusy(false);
      await onSave(code);
    } catch (e) {
      toast.error(t(e instanceof Error ? e.message : "QR을 읽지 못했어요."));
      setBusy(false);
    }
  };

  return (
    <div className="mt-2 rounded-2xl bg-fill p-3">
      <ol className="mb-3 space-y-1.5 text-[12.5px] leading-relaxed text-ink-muted">
        {KAKAO_STEPS.map((s, i) => (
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
            setAwaiting(true);
            setReturned(false);
            openPaymentApp("kakao");
          }}
        >
          <ExternalLink />
          {t("카카오톡 열기")}
        </Button>
        <Button disabled={busy} onClick={paste} className={cn(returned && "ring-4 ring-primary/25")}>
          {busy ? <Loader2 className="animate-spin" /> : null}
          {t("복사한 링크 붙여넣기")}
        </Button>
      </div>
      {awaiting && (
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          {t("앱이 열리지 않으면 설치한 뒤 다시 눌러 주세요.")}{" "}
          <a href={paymentStoreUrl("kakao")} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary">
            {t("앱 설치")}
          </a>
        </p>
      )}
      <div className="mt-2 flex gap-2">
        <Input
          aria-label={t("송금 링크 직접 입력")}
          placeholder="qr.kakaopay.com/…"
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          className="h-11 bg-white text-sm"
          autoCapitalize="none"
          autoCorrect="off"
        />
        <Button size="sm" className="h-11" disabled={busy || !manual.trim()} onClick={() => onSave(manual)}>
          {t("저장")}
        </Button>
      </div>
      <button type="button" disabled={busy} onClick={() => fileInput.current?.click()} className="mt-2 flex min-h-11 items-center gap-1.5 text-xs font-semibold text-ink-muted">
        <Camera className="h-4 w-4" />
        {t("송금코드 QR 이미지로 등록")}
      </button>
      <input
        ref={fileInput}
        type="file"
        hidden
        accept="image/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void scanQr(file);
        }}
      />
    </div>
  );
}
