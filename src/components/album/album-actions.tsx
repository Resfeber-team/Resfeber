"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Download, Loader2, Replay, Share2, Trash2, X } from "@/components/icons";
import { ProgressRing } from "@/components/album/progress-ring";
import type { UploadItem } from "@/lib/photo-upload";
import { retryAllFailed } from "@/lib/photo-upload";
import { cn } from "@/lib/utils";
const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
/** 업로드 버튼 + 진행률 링 */
export function UploadFab({ tripId, uploads, onPick, hidden }: {
    tripId: string;
    uploads: UploadItem[];
    onPick: () => void;
    hidden?: boolean;
}) {
    const translateUI = useTranslation();
    const running = uploads.filter((u) => u.status !== "done" && u.status !== "error");
    const failed = uploads.filter((u) => u.status === "error");
    const batch = uploads.filter((u) => u.status !== "error");
    const progress = batch.length ? batch.reduce((a, u) => a + (u.status === "done" ? 1 : u.progress), 0) / batch.length : 0;
    const doneCount = batch.filter((u) => u.status === "done").length;
    const busy = running.length > 0;
    return (<div className="pointer-events-none fixed inset-x-0 lg:left-[var(--side-w)] bottom-nav-offset z-20 mx-auto flex max-w-lg flex-col items-end gap-2 px-4 lg:bottom-6 lg:max-w-none lg:items-center">
      <AnimatePresence>
        {translateUI(!hidden && failed.length > 0 && (<motion.button key="failed" type="button" initial={{ opacity: 0, y: 8, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.9 }} transition={SPRING} onClick={() => retryAllFailed(tripId)} className="pointer-events-auto flex h-10 items-center gap-1.5 rounded-full bg-danger px-4 text-[13px] font-semibold text-white shadow-float active:scale-95">
            <Replay className="h-4 w-4"/>
            {translateUI(failed.length)}{translateUI("장 실패 · 다시 시도")}</motion.button>))}
        {translateUI(!hidden && (<motion.button key="fab" type="button" layout initial={{ opacity: 0, y: 16, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.8 }} transition={SPRING} onClick={onPick} aria-label={translateUI("사진 올리기")} className="pointer-events-auto flex h-14 items-center gap-2.5 rounded-full bg-brand pl-2 pr-5 text-[15px] font-bold text-white shadow-[0_12px_32px_-10px_rgba(79,70,229,0.75)] active:scale-95 lg:w-[420px] lg:justify-center lg:rounded-[26px] lg:transition-[filter] lg:hover:brightness-110">
            <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
              {translateUI(busy && <ProgressRing value={progress} size={40} stroke={3} className="absolute inset-0"/>)}
              <Camera weight={busy ? "regular" : "fill"} className="h-5 w-5"/>
            </span>
            <motion.span layout="position" className="tabular">
              {translateUI(busy ? `${doneCount}/${batch.length} 올리는 중` : "사진 올리기")}
            </motion.span>
          </motion.button>))}
      </AnimatePresence>
    </div>);
}
/** 선택 모드 하단 바 */
export function SelectionBar({ open, count, canDelete, busy, onShare, onDownload, onDelete, onCancel, }: {
    open: boolean;
    count: number;
    canDelete: boolean;
    busy: "share" | "save" | "delete" | null;
    onShare: () => void;
    onDownload: () => void;
    onDelete: () => void;
    onCancel: () => void;
}) {
    const translateUI = useTranslation();
    return (<AnimatePresence>
      {translateUI(open && (<motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={SPRING} className="fixed inset-x-0 lg:left-[var(--side-w)] bottom-nav-offset z-30 mx-auto max-w-lg px-4">
          <div className="glass flex items-center gap-1 rounded-2xl p-1.5 shadow-float ring-1 ring-black/5">
            <button type="button" onClick={onCancel} aria-label={translateUI("선택 취소")} className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted active:bg-fill">
              <X className="h-5 w-5"/>
            </button>
            <p className="min-w-0 flex-1 truncate text-[15px] font-bold tabular">{translateUI(count ? `${count}장 선택` : "사진을 선택하세요")}</p>
            <BarButton label={translateUI("공유")} disabled={!count || busy !== null} busy={busy === "share"} onClick={onShare}>
              <Share2 />
            </BarButton>
            <BarButton label={translateUI("저장")} disabled={!count || busy !== null} busy={busy === "save"} onClick={onDownload}>
              <Download />
            </BarButton>
            <BarButton label={translateUI("삭제")} danger disabled={!count || !canDelete || busy !== null} busy={busy === "delete"} onClick={onDelete}>
              <Trash2 />
            </BarButton>
          </div>
        </motion.div>))}
    </AnimatePresence>);
}
function BarButton({ label, disabled, busy, danger, onClick, children, }: {
    label: string;
    disabled?: boolean;
    busy?: boolean;
    danger?: boolean;
    onClick: () => void;
    children: React.ReactNode;
}) {
    const translateUI = useTranslation();
    return (<button type="button" aria-label={translateUI(label)} disabled={disabled} onClick={onClick} className={cn("flex h-12 w-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors active:bg-fill disabled:opacity-35 [&_svg]:h-[22px] [&_svg]:w-[22px]", danger ? "text-danger" : "text-ink")}>
      {translateUI(busy ? <Loader2 className="animate-spin"/> : children)}
      {translateUI(label)}
    </button>);
}
