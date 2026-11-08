"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { Camera, Check, Flashlight, ImageSquare, Keyboard, Loader2, X } from "@/components/icons";
import { parseBcbp, type Bcbp } from "@/lib/bcbp";
import { normalizeBarcodeFormat } from "@/lib/flight";
import { cn } from "@/lib/utils";
import type { BarcodeFormat } from "@/types/db";
export type ScanResult = {
    text: string;
    format: BarcodeFormat | null;
    bcbp: Bcbp | null;
};
type Reader = typeof import("zxing-wasm/reader");
const FORMATS = ["PDF417", "Aztec", "QRCode", "DataMatrix"] as const;
let readerPromise: Promise<Reader> | null = null;
function loadReader() {
    if (!readerPromise) {
        readerPromise = import("zxing-wasm/reader").catch((e) => {
            readerPromise = null;
            throw e;
        });
    }
    return readerPromise;
}
/** 이미지(카메라 프레임 또는 파일)에서 탑승권 바코드를 찾는다 */
async function decode(input: Blob | ImageData, thorough: boolean) {
    const { readBarcodes } = await loadReader();
    const results = await readBarcodes(input, {
        formats: [...FORMATS],
        maxNumberOfSymbols: 1,
        tryHarder: thorough,
        tryRotate: true,
        tryInvert: thorough,
        tryDownscale: true,
    });
    const hit = results.find((r) => r.isValid && r.text);
    return hit ? { text: hit.text, format: normalizeBarcodeFormat(hit.format) } : null;
}
type CamState = "idle" | "starting" | "live" | "denied" | "unsupported";
export function FlightScanner({ open, onClose, onResult, onManual, refDate, }: {
    open: boolean;
    onClose: () => void;
    onResult: (r: ScanResult) => void;
    onManual?: () => void;
    /** 바코드의 율리우스 날짜를 해석할 기준일 */
    refDate?: Date;
}) {
    const translateUI = useTranslation();
    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const doneRef = useRef(false);
    /** 스캐너를 열 때마다 바뀌는 번호 (이전에 열었던 세션의 늦은 결과를 버린다) */
    const sessionRef = useRef(0);
    const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [cam, setCam] = useState<CamState>("idle");
    const [torch, setTorch] = useState<boolean | null>(null);
    const [busy, setBusy] = useState(false);
    const [success, setSuccess] = useState(false);
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);
    const stop = useCallback(() => {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
    }, []);
    // 부모가 렌더할 때마다 카메라가 다시 켜지지 않도록 ref 로 보관
    const onResultRef = useRef(onResult);
    onResultRef.current = onResult;
    const refDateRef = useRef(refDate);
    refDateRef.current = refDate;
    const finish = useCallback((hit: {
        text: string;
        format: BarcodeFormat | null;
    }, session: number) => {
        if (doneRef.current || session !== sessionRef.current)
            return;
        doneRef.current = true;
        navigator.vibrate?.(40);
        setSuccess(true);
        stop();
        const bcbp = parseBcbp(hit.text, refDateRef.current ?? new Date());
        successTimer.current = setTimeout(() => {
            successTimer.current = null;
            if (session === sessionRef.current)
                onResultRef.current({ ...hit, bcbp });
        }, 450);
    }, [stop]);
    // 카메라 시작 + 프레임 디코딩 루프
    useEffect(() => {
        if (!open)
            return;
        const sessions = sessionRef;
        const session = ++sessions.current;
        doneRef.current = false;
        setSuccess(false);
        setTorch(null);
        let alive = true;
        let timer: ReturnType<typeof setTimeout> | null = null;
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        loadReader().catch(() => undefined);
        const tick = async () => {
            const v = videoRef.current;
            if (!alive || doneRef.current)
                return;
            if (v && ctx && v.readyState >= 2 && v.videoWidth) {
                const scale = Math.min(1, 1280 / v.videoWidth);
                canvas.width = Math.round(v.videoWidth * scale);
                canvas.height = Math.round(v.videoHeight * scale);
                ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
                try {
                    const hit = await decode(ctx.getImageData(0, 0, canvas.width, canvas.height), false);
                    if (hit && alive)
                        return finish(hit, session);
                }
                catch {
                    // 디코더 로딩 실패 등은 다음 프레임에서 재시도
                }
            }
            if (alive)
                timer = setTimeout(tick, 180);
        };
        (async () => {
            if (!navigator.mediaDevices?.getUserMedia) {
                setCam("unsupported");
                return;
            }
            setCam("starting");
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    audio: false,
                    video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
                });
                if (!alive) {
                    stream.getTracks().forEach((t) => t.stop());
                    return;
                }
                streamRef.current = stream;
                const track = stream.getVideoTracks()[0];
                const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & {
                    torch?: boolean;
                };
                if (caps.torch)
                    setTorch(false);
                const v = videoRef.current;
                if (v) {
                    v.srcObject = stream;
                    await v.play().catch(() => undefined);
                }
                setCam("live");
                tick();
            }
            catch (e) {
                setCam(e instanceof DOMException && e.name === "NotAllowedError" ? "denied" : "unsupported");
            }
        })();
        return () => {
            alive = false;
            // 닫히면 세션을 끝내 진행 중인 디코딩·성공 타이머가 결과를 넘기지 않게 한다
            sessions.current++;
            if (timer)
                clearTimeout(timer);
            if (successTimer.current) {
                clearTimeout(successTimer.current);
                successTimer.current = null;
            }
            stop();
            setCam("idle");
        };
    }, [open, finish, stop]);
    const toggleTorch = async () => {
        const track = streamRef.current?.getVideoTracks()[0];
        if (!track || torch === null)
            return;
        try {
            await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] });
            setTorch(!torch);
        }
        catch {
            setTorch(null);
        }
    };
    const onFile = async (file: File | undefined) => {
        if (!file)
            return;
        const session = sessionRef.current;
        setBusy(true);
        try {
            const hit = await decode(file, true);
            if (session !== sessionRef.current)
                return;
            if (hit)
                finish(hit, session);
            else
                toast.error(translateUI("바코드를 찾지 못했어요. 바코드가 크게 보이는 스크린샷으로 다시 시도해 주세요."));
        }
        catch {
            if (session === sessionRef.current)
                toast.error(translateUI("이미지를 읽지 못했어요. 인터넷 연결을 확인해 주세요."));
        }
        finally {
            setBusy(false);
            if (fileRef.current)
                fileRef.current.value = "";
        }
    };
    if (!mounted)
        return null;
    return createPortal(<AnimatePresence>
      {translateUI(open && (<motion.div key="scanner" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="fixed inset-0 z-[70] flex flex-col overflow-hidden bg-night text-white" role="dialog" aria-modal="true" aria-label={translateUI("탑승권 스캔")}>
          <video ref={videoRef} playsInline muted className={cn("absolute inset-0 h-full w-full object-cover transition-opacity duration-500", cam === "live" ? "opacity-100" : "opacity-0")}/>

          {/* 상단 바 */}
          <div className="relative z-10 flex items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <button type="button" onClick={onClose} aria-label={translateUI("닫기")} className="press glass-dark flex h-11 w-11 items-center justify-center rounded-full ring-1 ring-white/10">
              <X className="h-5 w-5"/>
            </button>
            <p className="text-[15px] font-bold tracking-tight">{translateUI("탑승권 스캔")}</p>
            {translateUI(torch !== null ? (<button type="button" onClick={toggleTorch} aria-label={translateUI("플래시")} aria-pressed={torch} className={cn("press flex h-11 w-11 items-center justify-center rounded-full ring-1 ring-white/10", torch ? "bg-white text-night" : "glass-dark")}>
                <Flashlight className="h-5 w-5" weight={torch ? "fill" : "regular"}/>
              </button>) : (<span className="w-11"/>))}
          </div>

          {/* 스캔 프레임 */}
          <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-8">
            <div className="relative aspect-[4/3] w-full max-w-sm">
              <div className={cn("absolute inset-0 rounded-[28px] transition-colors duration-300", cam === "live" ? "shadow-[0_0_0_200vmax_rgba(7,11,24,0.55)]" : "")}/>
              {translateUI((["left-0 top-0 border-l-4 border-t-4 rounded-tl-[28px]", "right-0 top-0 border-r-4 border-t-4 rounded-tr-[28px]", "bottom-0 left-0 border-b-4 border-l-4 rounded-bl-[28px]", "bottom-0 right-0 border-b-4 border-r-4 rounded-br-[28px]"] as const).map((c) => (<motion.span key={c} className={cn("absolute h-12 w-12", c, success ? "border-success" : "border-white")} animate={success ? { scale: 0.92 } : { scale: [1, 1.04, 1] }} transition={success ? { duration: 0.25 } : { duration: 2.2, repeat: Infinity, ease: "easeInOut" }}/>)))}
              {translateUI(cam === "live" && !success && (<motion.div className="absolute inset-x-4 h-0.5 rounded-full bg-gradient-to-r from-transparent via-sky to-transparent shadow-[0_0_16px_4px_rgba(56,189,248,0.55)]" initial={{ top: "10%" }} animate={{ top: ["10%", "90%", "10%"] }} transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}/>))}
              <AnimatePresence>
                {translateUI(success && (<motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="absolute inset-0 m-auto flex h-20 w-20 items-center justify-center rounded-full bg-success text-white shadow-float">
                    <Check className="h-10 w-10"/>
                  </motion.div>))}
              </AnimatePresence>
              {translateUI(cam !== "live" && !success && (<div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[28px] bg-white/[0.04] px-6 text-center">
                  {translateUI(cam === "starting" || cam === "idle" ? (<Loader2 className="h-7 w-7 animate-spin text-white/70"/>) : (<>
                      <Camera className="h-8 w-8 text-white/70"/>
                      <p className="text-sm leading-relaxed text-white/80">
                        {translateUI(cam === "denied" ? "카메라 권한이 꺼져 있어요. 설정에서 허용하거나 스크린샷으로 불러와 주세요." : "이 기기에서는 카메라를 쓸 수 없어요. 스크린샷으로 불러와 주세요.")}
                      </p>
                    </>))}
                </div>))}
            </div>
            <p className="mt-6 text-center text-sm font-medium text-white/80">{translateUI("탑승권 바코드를 네모 안에 맞춰 주세요")}</p>
            <p className="mt-1 text-center text-xs text-white/50">{translateUI("PDF417 · QR · Aztec 모두 인식해요")}</p>
          </div>

          {/* 하단 액션 */}
          <div className="relative z-10 flex flex-col gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])}/>
            <button type="button" disabled={busy || success} onClick={() => fileRef.current?.click()} className="press flex h-14 items-center justify-center gap-2 rounded-2xl bg-white text-base font-bold text-night disabled:opacity-60">
              {translateUI(busy ? <Loader2 className="h-5 w-5 animate-spin"/> : <ImageSquare className="h-5 w-5" weight="bold"/>)}{translateUI("사진·스크린샷에서 불러오기")}</button>
            {translateUI(onManual && (<button type="button" onClick={onManual} className="press flex h-12 items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-white/75">
                <Keyboard className="h-5 w-5"/>{translateUI("직접 입력할게요")}</button>))}
          </div>
        </motion.div>))}
    </AnimatePresence>, document.body);
}
