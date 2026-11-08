export const FARE_MODEL_VERSION="2026-11-08-floors";
export type Fare={amount:number|null;currency:string;source:"api"|"estimate"|"unknown"|"free";min?:number;max?:number;basis?:string;sourceURL?:string};
export type FareContext={lat?:number;lng?:number;line?:string|null};
export function currencyAt(point:{lat:number;lng:number},fallback="USD") {
 if(point.lat>=32.5&&point.lat<=38.8&&point.lng>=124&&point.lng<=129.5)return "KRW";
 if(point.lat>=21.5&&point.lat<=25.5&&point.lng>=119&&point.lng<=122.2)return "TWD";
 if((point.lat>=30&&point.lat<=46&&point.lng>=129&&point.lng<=146)||(point.lat>=24&&point.lat<=29&&point.lng>=122.8&&point.lng<=131.5))return "JPY";
 return fallback;
}
/** Operator tariffs are reference estimates. Transfer discounts, tolls and waiting time are not included. */
export function estimateStepFare(mode:string,meters:number,currency:string,vehicle?:string|null,context:FareContext={}):Fare {
 if(mode==="WALK")return {amount:0,currency,source:"free"};
 const unknown:Fare={amount:null,currency,source:"unknown"};
 if(!Number.isFinite(meters)||meters<0)return unknown;
 const km=meters/1000,bus=vehicle==="BUS",rail=["SUBWAY","METRO_RAIL","TRAM","COMMUTER_TRAIN","RAIL","HEAVY_RAIL","HIGH_SPEED_TRAIN","LONG_DISTANCE_TRAIN"].includes(vehicle??"");
 if(mode==="TRANSIT"&&!bus&&!rail)return unknown;
 const tokyo=context.lat!=null&&context.lng!=null&&context.lat>=35.3&&context.lat<=36.1&&context.lng>=139&&context.lng<=140.5;
 let amount:number|null=null,basis="거리별 기본요금 참고 · 할인·할증 미반영",sourceURL:string|undefined;
 if(mode==="DRIVE"){
  if(currency==="JPY"){amount=500+Math.ceil(Math.max(0,meters-1000)/211)*100;basis="도쿄 택시 기본 1km 500엔 · 이후 211m당 100엔 · 대기·심야·통행료 별도";sourceURL="https://www.taxi-tokyo.or.jp/call/pricelist.html";}
  if(currency==="KRW")amount=4800+Math.ceil(Math.max(0,meters-1600)/131)*100;
  if(currency==="TWD")amount=85+Math.ceil(Math.max(0,meters-1250)/200)*5;
  if(currency==="THB")amount=35+Math.max(0,km-1)*6.5;
 }else if(mode==="TRANSIT"){
  if(currency==="JPY"){
   if(bus){amount=tokyo&&km<=15?210:230+Math.max(0,km-10)*15;basis=tokyo?"도쿄 도영버스 기본요금 210엔 참고 · 운영사·노선별 상이":"일본 시내버스 기본요금과 이동거리 기준";sourceURL="https://www.kotsu.metro.tokyo.jp/eng/tickets/index.html";}
   else if(tokyo&&["SUBWAY","METRO_RAIL"].includes(vehicle??"")&&km<=40){amount=km<=6?180:km<=11?210:km<=19?260:km<=27?300:330;basis="도쿄 메트로 거리별 일반 승차권 기준 · 타 운영사·환승 할인 별도";sourceURL="https://www.tokyometro.jp/lang_en/ticket/types/regular/index.html";}
   else {amount=180+Math.ceil(km/5)*80;basis="일본 철도 기본요금·거리 기준 · 특급·지정석 추가요금 별도";}
  }
  if(currency==="KRW")amount=(bus?1500:1550)+Math.ceil(Math.max(0,km-10)/5)*100;
  if(currency==="TWD")amount=bus?15+Math.max(0,km-8)*2:20+km*2;
  if(currency==="THB")amount=bus?15+km:20+km*2;
 }
 if(amount==null||!Number.isFinite(amount)||amount<=0)return unknown;
 const unit=currency==="KRW"?100:currency==="JPY"?10:1;amount=Math.ceil(amount/unit)*unit;
 const minimum=currency==="JPY"?(mode==="DRIVE"?500:bus?(tokyo&&km<=15?210:230):180):currency==="KRW"?(mode==="DRIVE"?4800:bus?1500:1550):currency==="TWD"?(mode==="DRIVE"?85:bus?15:20):mode==="DRIVE"?35:bus?15:20;
 return {amount,currency,source:"estimate",min:Math.max(minimum,Math.floor(amount*.8/unit)*unit),max:Math.ceil(amount*1.3/unit)*unit,basis,sourceURL};
}
export function sumFares(fares:Fare[],currency:string):Fare{
 if(!fares.length||fares.some(f=>f.amount==null||f.currency!==currency))return {amount:null,currency,source:"unknown"};
 return {amount:fares.reduce((n,f)=>n+f.amount!,0),currency,source:fares.every(f=>f.source==="free")?"free":"estimate",min:fares.reduce((n,f)=>n+(f.min??f.amount!),0),max:fares.reduce((n,f)=>n+(f.max??f.amount!),0)};
}
