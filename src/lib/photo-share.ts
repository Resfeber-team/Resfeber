"use client";

import { format } from "date-fns";
import { toast } from "sonner";
import { getFullUrl } from "@/hooks/use-trip-photos";
import type { MarkerPhoto } from "@/types/db";

type SharablePhoto = Pick<MarkerPhoto, "id" | "path" | "taken_at" | "created_at">;

function fileName(p: SharablePhoto) {
  const ext = p.path.split(".").pop() || "jpg";
  const stamp = format(new Date(p.taken_at ?? p.created_at), "yyyyMMdd_HHmmss");
  return `resfeber_${stamp}_${p.id.slice(0, 4)}.${ext}`;
}

/** 공유 시트는 사용자 동작 직후에만 열려서, 보고 있는 사진은 미리 받아둔다 */
const fileCache = new Map<string, Promise<File>>();

function loadFile(p: SharablePhoto) {
  const hit = fileCache.get(p.id);
  if (hit) return hit;
  const job = (async () => {
    const url = await getFullUrl(p);
    if (!url) throw new Error("url");
    const res = await fetch(url);
    if (!res.ok) throw new Error("fetch");
    const blob = await res.blob();
    return new File([blob], fileName(p), { type: blob.type || "image/jpeg" });
  })();
  job.catch(() => fileCache.delete(p.id));
  fileCache.set(p.id, job);
  if (fileCache.size > 24) fileCache.delete(fileCache.keys().next().value as string);
  return job;
}

export function prefetchPhotoFile(p: SharablePhoto) {
  loadFile(p).catch(() => {});
}

function toFiles(photos: SharablePhoto[]) {
  return Promise.all(photos.map((p) => loadFile(p)));
}

function saveFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** 기기에 저장 */
export async function downloadPhotos(photos: SharablePhoto[]) {
  const files = await toFiles(photos);
  for (const f of files) {
    saveFile(f);
    // 브라우저가 연속 다운로드를 막지 않도록 간격을 둔다
    if (files.length > 1) await new Promise((r) => setTimeout(r, 250));
  }
}

/** 공유 시트로 보내기. 파일 공유를 못 하면 다운로드로 대신한다. */
export async function sharePhotos(photos: SharablePhoto[]): Promise<"shared" | "downloaded" | "cancelled" | "deferred"> {
  const files = await toFiles(photos);
  const nav = typeof navigator !== "undefined" ? navigator : null;
  if (nav?.share && nav.canShare?.({ files })) {
    try {
      await nav.share({ files });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      // 다운로드를 기다리는 사이 사용자 동작이 만료되면 버튼을 한 번 더 누르게 한다
      if (e instanceof DOMException && e.name === "NotAllowedError") {
        toast(`사진 ${files.length}장이 준비됐어요`, {
          action: { label: "공유하기", onClick: () => nav.share({ files }).catch(() => {}) },
          duration: 8000,
        });
        return "deferred";
      }
    }
  }
  for (const f of files) saveFile(f);
  return "downloaded";
}
