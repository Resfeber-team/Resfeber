"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect } from "react";
import { createPortal } from "react-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "@/components/icons";
import { useTranslation } from "@/components/i18n/language-provider";
export function PlacePhotoViewer({photos,authors,index,onIndex,onClose}:{photos:string[];authors:{name:string;uri:string|null}[][];index:number|null;onIndex:(n:number)=>void;onClose:()=>void}){
 const t=useTranslation();
 useEffect(()=>{if(index==null)return;const key=(e:KeyboardEvent)=>{if(e.key==="ArrowRight")onIndex((index+1)%photos.length);if(e.key==="ArrowLeft")onIndex((index+photos.length-1)%photos.length);};document.addEventListener("keydown",key);return()=>document.removeEventListener("keydown",key);},[index,photos.length,onIndex]);
 if(index==null||typeof document==="undefined")return null;
 return createPortal(<Dialog.Root open onOpenChange={v=>{if(!v)onClose();}}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-[90] bg-black/95"/><Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-[100] flex flex-col text-white outline-none"><Dialog.Title className="sr-only">{t("장소 사진")}</Dialog.Title><div className="flex shrink-0 items-center justify-between px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))]"><span className="text-sm tabular">{index+1} / {photos.length}</span><Dialog.Close aria-label={t("닫기")} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10"><X className="h-5 w-5"/></Dialog.Close></div><div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto"><img src={photos[index]} alt={t("장소 사진")} className="max-h-full w-full object-contain"/>{photos.length>1&&<><button aria-label={t("이전 사진")} className="absolute left-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/50" onClick={()=>onIndex((index+photos.length-1)%photos.length)}><ChevronLeft/></button><button aria-label={t("다음 사진")} className="absolute right-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/50" onClick={()=>onIndex((index+1)%photos.length)}><ChevronRight/></button></>}</div><p className="shrink-0 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-xs text-white/70">{(authors[index]??[]).map((a,i)=>a.uri?<a className="mx-1 underline" key={i} href={a.uri} target="_blank" rel="noreferrer">{a.name}</a>:<span key={i}>{a.name} </span>)}</p></Dialog.Content></Dialog.Portal></Dialog.Root>,document.body);
}
