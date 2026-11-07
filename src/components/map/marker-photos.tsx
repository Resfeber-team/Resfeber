"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { Camera, Loader2, Trash2, X } from "@/components/icons";
import { toast } from "sonner";
import { useTrip } from "@/components/trip/trip-provider";
import { PHOTO_BUCKET, useMarkerPhotos, type PhotoWithUrl } from "@/hooks/use-marker-photos";
import { compressImage } from "@/lib/image";
import { createClient } from "@/lib/supabase/client";
import type { MarkerPhoto } from "@/types/db";

export function MarkerPhotos({ markerId }: { markerId: string }) {
  const { trip, me } = useTrip();
  const { photos, setRows } = useMarkerPhotos(trip.id, markerId);
  const [uploading, setUploading] = useState(false);
  const [viewing, setViewing] = useState<PhotoWithUrl | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const supabase = createClient();

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    for (const file of Array.from(files).slice(0, 5)) {
      const blob = await compressImage(file);
      const path = `${trip.id}/${markerId}/${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (error) {
        toast.error("사진을 올리지 못했어요.");
        continue;
      }
      const { data, error: rowError } = await supabase
        .from("marker_photos")
        .insert({ marker_id: markerId, trip_id: trip.id, user_id: me.id, path })
        .select()
        .single();
      if (rowError) {
        await supabase.storage.from(PHOTO_BUCKET).remove([path]);
        toast.error("사진 정보를 저장하지 못했어요.");
        continue;
      }
      setRows((prev) => [data as MarkerPhoto, ...prev]);
    }
    setUploading(false);
    if (input.current) input.current.value = "";
  };

  const remove = async (p: PhotoWithUrl) => {
    if (!window.confirm("사진을 삭제할까요?")) return;
    setViewing(null);
    setRows((prev) => prev.filter((r) => r.id !== p.id));
    await supabase.from("marker_photos").delete().eq("id", p.id);
    await supabase.storage.from(PHOTO_BUCKET).remove([p.path]);
  };

  return (
    <section>
      <h3 className="mb-2 text-sm font-bold">우리 사진 {photos.length > 0 && <span className="text-secondary">{photos.length}</span>}</h3>
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={uploading}
          className="flex h-24 w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-light text-xs font-semibold text-secondary"
        >
          {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
          {uploading ? "올리는 중" : "사진 추가"}
        </button>
        {photos.map((p) => (
          <button key={p.id} type="button" onClick={() => setViewing(p)} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl">
            <img src={p.url} alt="" className="h-full w-full object-cover" loading="lazy" />
          </button>
        ))}
      </div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} />

      {viewing && (
        <div className="fixed inset-0 z-[60] flex flex-col bg-black/95 pt-safe" role="dialog" aria-label="사진 보기">
          <div className="flex justify-between p-2">
            {viewing.user_id === me.id ? (
              <button type="button" aria-label="사진 삭제" onClick={() => remove(viewing)} className="flex h-12 w-12 items-center justify-center text-white">
                <Trash2 className="h-5 w-5" />
              </button>
            ) : (
              <span />
            )}
            <button type="button" aria-label="닫기" onClick={() => setViewing(null)} className="flex h-12 w-12 items-center justify-center text-white">
              <X className="h-6 w-6" />
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center p-4" onClick={() => setViewing(null)}>
            <img src={viewing.url} alt="" className="max-h-full max-w-full rounded-lg object-contain" />
          </div>
        </div>
      )}
    </section>
  );
}
