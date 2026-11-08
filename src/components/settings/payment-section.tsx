"use client";
import {useRef,useState} from "react";
import {Camera,Check,ExternalLink} from "@/components/icons";
import {useTranslation} from "@/components/i18n/language-provider";
import {useTrip} from "@/components/trip/trip-provider";
import {createClient} from "@/lib/supabase/client";
import {invalidate} from "@/hooks/use-live-query";
import {parsePaymentLink} from "@/lib/payment-links";
import {Card} from "@/components/ui/card";
import {toast} from "sonner";
export function PaymentSection(){
 const t=useTranslation(),{me,trip,members}=useTrip();
 const profile=members.find(m=>m.user_id===me.id)?.profile??me;
 const input=useRef<HTMLInputElement>(null),provider=useRef<"toss"|"kakao">("toss");
 const [busy,setBusy]=useState(false);
 const [connected,setConnected]=useState<{toss:string|null;kakao:string|null}>({toss:profile.toss_id??null,kakao:profile.kakaopay_code??null});
 const scan=async(file:File)=>{if(busy)return;setBusy(true);try{
   if(file.size>10*1024*1024)throw new Error("10MB 이하의 QR 이미지를 골라 주세요.");
   const {readBarcodes}=await import("zxing-wasm/reader");
   const results=await readBarcodes(file,{formats:["QRCode"],tryHarder:true});
   const code=results[0]?.text;if(!code)throw new Error("QR 코드를 찾지 못했어요. 선명한 이미지를 골라 주세요.");
   // A QR must carry an official provider URL, never an arbitrary plain identifier.
   if(!/^https?:\/\//i.test(code))throw new Error("송금 앱에서 공유한 내 QR 이미지를 골라 주세요.");
   const value=parsePaymentLink(provider.current,code);if(!value)throw new Error("송금 링크를 확인해 주세요.");
   const column=provider.current==="toss"?"toss_id":"kakaopay_code";
   const {error}=await createClient().from("profiles").update({[column]:value}).eq("id",me.id);if(error)throw error;
   setConnected(p=>({...p,[provider.current]:value}));invalidate(`members:${trip.id}`);toast.success(t("송금 QR을 등록했어요."));
 }catch(e){toast.error(t(e instanceof Error?e.message:"연결하지 못했어요."));}finally{setBusy(false);}};
 return <Card id="payment" className="scroll-mt-20"><h2 className="font-semibold">{t("송금 앱")}</h2><p className="mb-3 mt-1 text-xs leading-relaxed text-ink-muted">{t("내 송금 QR을 선택하면 링크 입력과 저장 없이 등록돼요.")}</p><div className="divide-y divide-border">{([{key:"toss",label:"토스"},{key:"kakao",label:"카카오페이"}] as const).map(p=><div key={p.key} className="flex min-h-16 items-center gap-3 py-2"><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${p.key==="toss"?"bg-[#0064ff] text-white":"bg-[#ffeb00] text-[#191919]"}`}>{p.key==="toss"?"toss":"pay"}</span><div className="flex-1"><p className="text-sm font-semibold">{t(p.label)}</p><p className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted">{connected[p.key]?<><Check className="h-3 w-3"/>{t("송금 QR 등록됨")}</>:t("미등록")}</p></div><button type="button" disabled={busy} onClick={()=>{provider.current=p.key;input.current?.click();}} className="flex min-h-11 items-center gap-1.5 rounded-xl bg-fill px-3 text-xs font-semibold disabled:opacity-50"><Camera className="h-4 w-4"/>{t(busy&&provider.current===p.key?"읽는 중…":connected[p.key]?"QR 변경":"QR로 등록")}</button></div>)}</div><details className="mt-2"><summary className="min-h-11 cursor-pointer py-3 text-xs text-ink-muted">{t("앱 계정 자동 연결 안내")}</summary><p className="text-xs leading-relaxed text-ink-muted">{t("앱 계정을 자동으로 가져오는 연결은 아직 제공되지 않아요. 카카오페이는 제휴가 승인된 서비스에서만 지원해요.")}</p><a href="https://developers.kakaopay.com/products/moneytransfer/sendmoney.code" target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1 text-xs text-primary">{t("공식 안내")}<ExternalLink className="h-3 w-3"/></a></details><input ref={input} type="file" hidden accept="image/*" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void scan(file);}}/></Card>;
}
