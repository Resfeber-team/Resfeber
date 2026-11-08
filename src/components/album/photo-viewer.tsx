"use client";
import { useTranslation } from "@/components/i18n/language-provider";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { toast } from "sonner";
import { Check, ChevronRight, Download, Loader2, MapPin, Pencil, Share2, Trash2, X } from "@/components/icons";
import { useTrip } from "@/components/trip/trip-provider";
import { UserAvatar } from "@/components/user-avatar";
import { getFullUrl, peekFullUrl, refreshSignedUrl, useSignedUrlVersion, type TripPhoto } from "@/hooks/use-trip-photos";
import { deletePhotos, distanceMeters, updatePhoto } from "@/lib/photo-upload";
import { downloadPhotos, prefetchPhotoFile, sharePhotos } from "@/lib/photo-share";
import { cn } from "@/lib/utils";
import type { MarkerPhoto } from "@/types/db";
const GAP = 16;
const SPRING = { type: "spring", stiffness: 320, damping: 36, mass: 0.9 } as const;
const MAX_ZOOM = 2.6;
export type PhotoViewerProps = {
    photos: TripPhoto[];
    /** 열 사진 인덱스. null이면 닫힘 */
    index: number | null;
    onClose: () => void;
    onIndexChange?: (index: number) => void;
    /** 바텀시트 안에서 열 때: 장소 연결·이동을 숨긴다 */
    embedded?: boolean;
    onDeleted?: (ids: string[]) => void;
    onPatched?: (id: string, patch: Partial<MarkerPhoto>) => void;
};
/** 전체 화면 사진 뷰어 (좌우 스와이프, 아래로 닫기, 두 번 탭 확대) */
export function PhotoViewer(props: PhotoViewerProps) {
    const translateUI = useTranslation();
    const open = props.index !== null && props.photos.length > 0;
    // 포커스 가두기·복귀, 스크롤 잠금, 바깥 요소 aria-hidden은 Radix Dialog가 맡는다.
    // 닫힘 애니메이션 동안 남아 있도록 Portal·Content는 forceMount 하고 AnimatePresence로 마운트를 관리한다.
    return (<Dialog.Root open={open} onOpenChange={(next) => !next && props.onClose()}>
      <AnimatePresence>
        {translateUI(open && (<Dialog.Portal key="viewer" forceMount>
            <ViewerInner {...props} startIndex={props.index ?? 0}/>
          </Dialog.Portal>))}
      </AnimatePresence>
    </Dialog.Root>);
}
function useViewport() {
    const [size, setSize] = useState(() => (typeof window === "undefined" ? { w: 390, h: 844 } : { w: window.innerWidth, h: window.innerHeight }));
    useEffect(() => {
        const update = () => setSize({ w: window.innerWidth, h: window.innerHeight });
        update();
        window.addEventListener("resize", update);
        return () => window.removeEventListener("resize", update);
    }, []);
    return size;
}
/** 현재·앞뒤 사진의 원본 URL (공용 서명 캐시 사용, 만료되면 다시 서명) */
function useFullUrls(photos: TripPhoto[], idx: number) {
    const version = useSignedUrlVersion();
    useEffect(() => {
        [idx, idx + 1, idx - 1].forEach((i) => {
            const p = photos[i];
            if (p && !peekFullUrl(p))
                getFullUrl(p);
        });
    }, [photos, idx, version]);
    const urls: Record<string, string | undefined> = {};
    [idx - 1, idx, idx + 1].forEach((i) => {
        const p = photos[i];
        if (p)
            urls[p.id] = peekFullUrl(p) ?? undefined;
    });
    return urls;
}
function ViewerInner({ photos, startIndex, onClose, onIndexChange, embedded, onDeleted, onPatched }: PhotoViewerProps & {
    startIndex: number;
}) {
    const translateUI = useTranslation();
    const { w: W, h: H } = useViewport();
    const S = W + GAP;
    const [currentId, setCurrentId] = useState(() => photos[Math.min(startIndex, photos.length - 1)]?.id);
    const lastIdx = useRef(startIndex);
    let idx = photos.findIndex((p) => p.id === currentId);
    if (idx < 0)
        idx = Math.min(lastIdx.current, photos.length - 1);
    lastIdx.current = idx;
    const photo = photos[idx];
    const x = useMotionValue(-idx * S);
    const y = useMotionValue(0);
    const backdrop = useTransform(y, [0, H * 0.5], [1, 0]);
    const shrink = useTransform(y, [0, H], [1, 0.75]);
    const lockAxis = useRef<"x" | "y" | null>(null);
    const [chrome, setChrome] = useState(true);
    const [zoomed, setZoomed] = useState(false);
    const urls = useFullUrls(photos, idx);
    // 스와이프가 아닌 이유(삭제·회전)로 위치가 바뀌면 트랙을 바로 맞춘다
    const expected = useRef(idx);
    const prevS = useRef(S);
    useEffect(() => {
        if (idx !== expected.current || S !== prevS.current)
            x.set(-idx * S);
        expected.current = idx;
        prevS.current = S;
        if (photo && photo.id !== currentId)
            setCurrentId(photo.id);
    }, [idx, S, photo, currentId, x]);
    const indexCb = useRef(onIndexChange);
    indexCb.current = onIndexChange;
    useEffect(() => {
        indexCb.current?.(idx);
    }, [idx]);
    useEffect(() => {
        if (!photos.length)
            onClose();
    }, [photos.length, onClose]);
    // 공유 시트를 바로 열 수 있도록 보고 있는 사진을 미리 받아둔다
    useEffect(() => {
        if (!photo)
            return;
        const t = setTimeout(() => prefetchPhotoFile(photo), 700);
        return () => clearTimeout(t);
    }, [photo]);
    const go = useCallback((dir: 1 | -1, velocity = 0) => {
        const next = idx + dir;
        if (next < 0 || next >= photos.length) {
            animate(x, -idx * S, SPRING);
            return;
        }
        setZoomed(false);
        expected.current = next;
        animate(x, -next * S, { ...SPRING, velocity });
        setCurrentId(photos[next].id);
    }, [idx, photos, S, x]);
    const close = useCallback(() => {
        animate(y, H * 0.6, { duration: 0.18, ease: "easeIn" });
        onClose();
    }, [H, onClose, y]);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.target as HTMLElement | null)?.closest("textarea,input"))
                return;
            if (e.key === "ArrowRight")
                go(1);
            else if (e.key === "ArrowLeft")
                go(-1);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [go, close]);
    const onDragEnd = (_: unknown, info: PanInfo) => {
        const axis = lockAxis.current ?? (Math.abs(info.offset.y) > Math.abs(info.offset.x) ? "y" : "x");
        lockAxis.current = null;
        if (axis === "y") {
            if (info.offset.y > 110 || info.velocity.y > 650)
                close();
            else
                animate(y, 0, SPRING);
            return;
        }
        const threshold = W * 0.18;
        if (info.offset.x < -threshold || info.velocity.x < -480)
            go(1, info.velocity.x);
        else if (info.offset.x > threshold || info.velocity.x > 480)
            go(-1, info.velocity.x);
        else
            animate(x, -idx * S, SPRING);
    };
    // 한 번 탭 = 메뉴 토글, 두 번 탭 = 확대
    const lastTap = useRef(0);
    const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const zoomPoint = useRef<{
        x: number;
        y: number;
    } | null>(null);
    const onTap = (e: MouseEvent | TouchEvent | PointerEvent) => {
        if ((e.target as HTMLElement | null)?.closest("[data-viewer-ui]"))
            return;
        const now = Date.now();
        if (now - lastTap.current < 280) {
            if (tapTimer.current)
                clearTimeout(tapTimer.current);
            lastTap.current = 0;
            const pt = "clientX" in e ? { x: e.clientX, y: e.clientY } : { x: W / 2, y: H / 2 };
            zoomPoint.current = pt;
            setZoomed((z) => !z);
            return;
        }
        lastTap.current = now;
        tapTimer.current = setTimeout(() => setChrome((c) => !c), 280);
    };
    if (!photo)
        return null;
    const range = [idx - 1, idx, idx + 1].filter((i) => i >= 0 && i < photos.length);
    return (<Dialog.Content asChild forceMount aria-describedby={undefined} onEscapeKeyDown={(e) => {
            e.preventDefault();
            // 설명 입력 중이면 입력란에서만 빠져나온다
            const active = document.activeElement;
            if (active instanceof HTMLTextAreaElement)
                active.blur();
            else
                close();
        }}
    // 화면 전체를 덮으므로 바깥 클릭(토스트 등)으로 닫지 않는다
    onInteractOutside={(e) => e.preventDefault()}>
      <motion.div className="fixed inset-0 z-[80] select-none overflow-hidden text-white" style={{ pointerEvents: "auto", touchAction: "none" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} data-vaul-no-drag="" onPointerDown={(e) => e.stopPropagation()}>
        <Dialog.Title className="sr-only">{translateUI("사진 보기")}</Dialog.Title>
        <motion.div className="absolute inset-0 bg-black" style={{ opacity: backdrop }}/>

        <motion.div className="absolute inset-0" style={{ x, y }} drag={!zoomed} dragDirectionLock onDirectionLock={(a) => (lockAxis.current = a)} dragMomentum={false} dragElastic={0.16} dragConstraints={{
            left: -(idx + (idx < photos.length - 1 ? 1 : 0)) * S,
            right: -(idx - (idx > 0 ? 1 : 0)) * S,
            top: 0,
            bottom: H,
        }} onDragEnd={onDragEnd} onTap={onTap}>
          {translateUI(range.map((i) => (<motion.div key={photos[i].id} className="absolute top-0 flex h-full items-center justify-center" style={{ left: i * S, width: W, scale: i === idx ? shrink : 1 }}>
              <Slide photo={photos[i]} full={urls[photos[i].id]} W={W} H={H} zoomed={i === idx && zoomed} zoomPoint={zoomPoint.current}/>
            </motion.div>)))}
        </motion.div>

        <ViewerChrome photo={photo} index={idx} total={photos.length} visible={chrome && !zoomed} embedded={embedded} onClose={close} onDeleted={(id) => {
            onDeleted?.([id]);
        }} onPatched={onPatched}/>
      </motion.div>
    </Dialog.Content>);
}
function fitSize(photo: TripPhoto, W: number, H: number) {
    if (!photo.width || !photo.height)
        return null;
    const s = Math.min(W / photo.width, H / photo.height);
    return { w: photo.width * s, h: photo.height * s };
}
function Slide({ photo, full, W, H, zoomed, zoomPoint, }: {
    photo: TripPhoto;
    full?: string;
    W: number;
    H: number;
    zoomed: boolean;
    zoomPoint: {
        x: number;
        y: number;
    } | null;
}) {
    const translateUI = useTranslation();
    const [fullLoaded, setFullLoaded] = useState(false);
    const retried = useRef<Set<string>>(new Set());
    const resign = (path: string | null) => {
        if (!path || retried.current.has(path))
            return;
        retried.current.add(path);
        refreshSignedUrl(path);
    };
    const scale = useMotionValue(1);
    const px = useMotionValue(0);
    const py = useMotionValue(0);
    const size = fitSize(photo, W, H);
    const box = size ?? { w: W, h: H };
    useEffect(() => {
        if (zoomed) {
            const pt = zoomPoint ?? { x: W / 2, y: H / 2 };
            const maxX = Math.max(0, (box.w * MAX_ZOOM - W) / 2);
            const maxY = Math.max(0, (box.h * MAX_ZOOM - H) / 2);
            const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
            animate(scale, MAX_ZOOM, SPRING);
            animate(px, clamp((W / 2 - pt.x) * (MAX_ZOOM - 1), maxX), SPRING);
            animate(py, clamp((H / 2 - pt.y) * (MAX_ZOOM - 1), maxY), SPRING);
        }
        else {
            animate(scale, 1, SPRING);
            animate(px, 0, SPRING);
            animate(py, 0, SPRING);
        }
        // 확대 상태 전환 시에만 실행
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [zoomed]);
    const maxX = Math.max(0, (box.w * MAX_ZOOM - W) / 2);
    const maxY = Math.max(0, (box.h * MAX_ZOOM - H) / 2);
    return (<motion.div className="relative" style={{ width: box.w, height: box.h, scale, x: px, y: py }} drag={zoomed} dragConstraints={{ left: -maxX, right: maxX, top: -maxY, bottom: maxY }} dragElastic={0.12}>
      {translateUI(photo.thumbUrl ? (<img src={photo.thumbUrl} alt="" draggable={false} onError={() => resign(photo.thumb_path ?? photo.path)} className={cn("absolute inset-0 h-full w-full object-contain transition-opacity duration-300", fullLoaded && "opacity-0")}/>) : (<div className="absolute inset-0 flex items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-white/60"/>
        </div>))}
      {full && (<img src={full} alt={photo.caption ?? ""} draggable={false} onLoad={() => setFullLoaded(true)} onError={() => {
                setFullLoaded(false);
                resign(photo.path);
            }} className={cn("absolute inset-0 h-full w-full object-contain transition-opacity duration-300", fullLoaded ? "opacity-100" : "opacity-0")}/>)}
    </motion.div>);
}
function ViewerChrome({ photo, index, total, visible, embedded, onClose, onDeleted, onPatched, }: {
    photo: TripPhoto;
    index: number;
    total: number;
    visible: boolean;
    embedded?: boolean;
    onClose: () => void;
    onDeleted: (id: string) => void;
    onPatched?: (id: string, patch: Partial<MarkerPhoto>) => void;
}) {
    const translateUI = useTranslation();
    const router = useRouter();
    const { trip, me, memberById, memberName, markers, setFocusMarkerId } = useTrip();
    const mine = photo.user_id === me.id;
    const uploader = memberById(photo.user_id)?.profile ?? (mine ? me : null);
    const marker = markers.find((m) => m.id === photo.marker_id);
    const [editing, setEditing] = useState(false);
    const [caption, setCaption] = useState(photo.caption ?? "");
    const [busy, setBusy] = useState<"share" | "save" | "delete" | "caption" | null>(null);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [picking, setPicking] = useState(false);
    useEffect(() => {
        setCaption(photo.caption ?? "");
        setEditing(false);
        setConfirmDelete(false);
        setPicking(false);
    }, [photo.id, photo.caption]);
    useEffect(() => {
        if (!confirmDelete)
            return;
        const t = setTimeout(() => setConfirmDelete(false), 3000);
        return () => clearTimeout(t);
    }, [confirmDelete]);
    const saveCaption = async () => {
        const next = caption.trim() || null;
        setEditing(false);
        if (next === (photo.caption ?? null))
            return;
        setBusy("caption");
        onPatched?.(photo.id, { caption: next });
        try {
            await updatePhoto(photo.id, { caption: next });
        }
        catch {
            onPatched?.(photo.id, { caption: photo.caption });
            toast.error(translateUI("설명을 저장하지 못했어요."));
        }
        setBusy(null);
    };
    const linkMarker = async (markerId: string | null) => {
        setPicking(false);
        onPatched?.(photo.id, { marker_id: markerId });
        try {
            await updatePhoto(photo.id, { marker_id: markerId });
            toast.success(translateUI(markerId ? "장소에 연결했어요." : "장소 연결을 해제했어요."));
        }
        catch {
            onPatched?.(photo.id, { marker_id: photo.marker_id });
            toast.error(translateUI("장소를 바꾸지 못했어요."));
        }
    };
    const share = async () => {
        setBusy("share");
        try {
            const r = await sharePhotos([photo]);
            if (r === "downloaded")
                toast.success(translateUI("사진을 저장했어요."));
        }
        catch {
            toast.error(translateUI("사진을 불러오지 못했어요."));
        }
        setBusy(null);
    };
    const save = async () => {
        setBusy("save");
        try {
            await downloadPhotos([photo]);
            toast.success(translateUI("사진을 저장했어요."));
        }
        catch {
            toast.error(translateUI("사진을 불러오지 못했어요."));
        }
        setBusy(null);
    };
    const remove = async () => {
        if (!confirmDelete) {
            setConfirmDelete(true);
            return;
        }
        setBusy("delete");
        try {
            await deletePhotos([photo]);
            onDeleted(photo.id);
            toast.success(translateUI("사진을 삭제했어요."));
        }
        catch {
            toast.error(translateUI("삭제하지 못했어요."));
        }
        setBusy(null);
        setConfirmDelete(false);
    };
    const goPlace = () => {
        if (!marker)
            return;
        setFocusMarkerId(marker.id);
        onClose();
        router.push(`/trips/${trip.id}/map`);
    };
    const sortedMarkers = useMemo(() => {
        if (photo.lat === null || photo.lng === null)
            return markers;
        const here = { lat: photo.lat, lng: photo.lng };
        return [...markers].sort((a, b) => distanceMeters(here, a) - distanceMeters(here, b));
    }, [markers, photo.lat, photo.lng]);
    const when = format(new Date(photo.time), "M월 d일 (EEE) a h:mm", { locale: ko });
    return (<>
      <motion.div data-viewer-ui="" className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/70 via-black/30 to-transparent pb-10 pt-safe" animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : -12 }} transition={{ duration: 0.2 }} style={{ pointerEvents: visible ? "auto" : "none" }}>
        <div className="mx-auto flex h-14 max-w-lg items-center gap-3 px-2">
          <button type="button" aria-label={translateUI("닫기")} onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full active:bg-white/10">
            <X className="h-6 w-6"/>
          </button>
          <UserAvatar id={photo.user_id} name={uploader?.display_name} src={uploader?.avatar_url} size={32} className="ring-white/60"/>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[15px] font-semibold">{translateUI(memberName(photo.user_id))}</p>
            <p className="truncate text-xs text-white/70 tabular">{translateUI(when)}</p>
          </div>
          <span className="mr-3 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold tabular backdrop-blur">
            {translateUI(index + 1)} / {translateUI(total)}
          </span>
        </div>
      </motion.div>

      <motion.div data-viewer-ui="" className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent pt-16" animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 16 }} transition={{ duration: 0.2 }} style={{ pointerEvents: visible ? "auto" : "none" }}>
        <div className="mx-auto flex max-w-lg flex-col gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {editing ? (<div className="flex items-end gap-2">
              <textarea autoFocus value={caption} maxLength={300} rows={2} onChange={(e) => setCaption(e.target.value)} onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    saveCaption();
                }
            }} placeholder={translateUI("이 순간을 한 줄로 남겨보세요")} className="min-h-[52px] flex-1 resize-none rounded-2xl bg-white/15 px-4 py-3 text-base leading-snug text-white outline-none ring-1 ring-white/20 backdrop-blur-xl placeholder:text-white/50 focus:ring-white/50"/>
              <button type="button" aria-label={translateUI("설명 저장")} onClick={saveCaption} className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-white text-ink active:scale-95">
                <Check className="h-5 w-5"/>
              </button>
            </div>) : photo.caption ? (<button type="button" disabled={!mine} onClick={() => setEditing(true)} className="text-left text-[15px] font-medium leading-relaxed text-white/95 disabled:cursor-default">
              {photo.caption}
              {translateUI(busy === "caption" && <Loader2 className="ml-2 inline h-4 w-4 animate-spin"/>)}
            </button>) : mine ? (<button type="button" onClick={() => setEditing(true)} className="flex items-center gap-1.5 self-start text-sm font-medium text-white/60 active:text-white">
              <Pencil className="h-4 w-4"/>{translateUI("설명 추가")}</button>) : null}

          {!embedded && (marker || mine) && (<div className="flex flex-wrap items-center gap-2">
              {marker ? (<button type="button" onClick={goPlace} className="flex h-9 max-w-full items-center gap-1.5 rounded-full bg-white/15 pl-3 pr-2.5 text-sm font-semibold ring-1 ring-white/15 backdrop-blur-xl active:scale-95">
                  <MapPin weight="fill" className="h-4 w-4 shrink-0 text-accent"/>
                  <span className="truncate">{marker.name}</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/60"/>
                </button>) : null}
              {translateUI(mine && (<button type="button" onClick={() => setPicking(true)} className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-white/70 ring-1 ring-white/20 active:scale-95">
                  {translateUI(!marker && <MapPin className="h-4 w-4"/>)}
                  {translateUI(marker ? "변경" : "장소 연결")}
                </button>))}
            </div>)}

          <div className="flex items-center justify-around border-t border-white/10 pt-2">
            <ActionButton label={translateUI("공유")} onClick={share} busy={busy === "share"}>
              <Share2 />
            </ActionButton>
            <ActionButton label={translateUI("저장")} onClick={save} busy={busy === "save"}>
              <Download />
            </ActionButton>
            {translateUI(mine && (<ActionButton label={translateUI(confirmDelete ? "한 번 더" : "삭제")} onClick={remove} busy={busy === "delete"} danger={confirmDelete}>
                <Trash2 />
              </ActionButton>))}
          </div>
        </div>
      </motion.div>

      <AnimatePresence>
        {translateUI(picking && (<motion.div data-viewer-ui="" className="absolute inset-0 z-10 flex flex-col justify-end bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPicking(false)}>
            <motion.div className="mx-auto max-h-[70dvh] w-full max-w-lg overflow-hidden rounded-t-[28px] bg-night-card" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={SPRING} onClick={(e) => e.stopPropagation()}>
              <div className="mx-auto mt-2.5 h-[5px] w-10 rounded-full bg-white/20"/>
              <p className="px-5 pb-2 pt-3 text-[17px] font-bold">{translateUI("어디서 찍은 사진인가요?")}</p>
              <div className="max-h-[56dvh] overflow-y-auto overscroll-contain px-3 pb-[max(1rem,env(safe-area-inset-bottom))]" style={{ touchAction: "pan-y" }}>
                {translateUI(photo.marker_id && (<button type="button" onClick={() => linkMarker(null)} className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-left text-danger active:bg-white/5">
                    <X className="h-5 w-5"/>{translateUI("연결 해제")}</button>))}
                {translateUI(sortedMarkers.length === 0 && <p className="px-3 py-6 text-center text-sm text-white/60">{translateUI("지도에 저장한 장소가 아직 없어요.")}</p>)}
                {translateUI(sortedMarkers.map((m) => (<button key={m.id} type="button" onClick={() => linkMarker(m.id)} className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-left active:bg-white/5">
                    <MapPin weight={m.id === photo.marker_id ? "fill" : "regular"} className={cn("h-5 w-5 shrink-0", m.id === photo.marker_id ? "text-accent" : "text-white/50")}/>
                    <span className="min-w-0 flex-1 truncate font-medium">{translateUI(m.name)}</span>
                    {translateUI(photo.lat !== null && photo.lng !== null && (<span className="shrink-0 text-xs text-white/50 tabular">{translateUI(formatDistance(distanceMeters({ lat: photo.lat, lng: photo.lng }, m)))}</span>))}
                  </button>)))}
              </div>
            </motion.div>
          </motion.div>))}
      </AnimatePresence>
    </>);
}
function formatDistance(m: number) {
    return m < 1000 ? `${Math.round(m)}m` : `${(m / 1000).toFixed(1)}km`;
}
function ActionButton({ label, onClick, busy, danger, children }: {
    label: string;
    onClick: () => void;
    busy?: boolean;
    danger?: boolean;
    children: React.ReactNode;
}) {
    const translateUI = useTranslation();
    return (<button type="button" onClick={onClick} disabled={busy} className={cn("flex min-h-[56px] min-w-[72px] flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold transition-colors active:bg-white/10 [&_svg]:h-6 [&_svg]:w-6", danger ? "text-danger" : "text-white")}>
      {translateUI(busy ? <Loader2 className="animate-spin"/> : children)}
      {translateUI(label)}
    </button>);
}
