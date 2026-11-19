import "server-only";
import { computeDirections, TransitousError } from "@/lib/server/directions";
import { currencyAt,estimateStepFare,type Fare } from "@/lib/transport-fares";
import { distanceM } from "@/lib/geo";
import type { TransportLeg,TravelMode } from "@/types/db";
type Place={name:string;lat:number;lng:number};
export function estimateTaxi(currency:string,meters:number){return estimateStepFare("DRIVE",meters,currency).amount;}
export async function computeLeg(from:Place,to:Place,departure:Date,displayCurrency:string,key:string,preferred:TravelMode|"auto"="auto"):Promise<TransportLeg>{
 const currency=currencyAt(to,displayCurrency);
 const [transit,walk,drive]=await Promise.all([computeDirections(from,to,"TRANSIT",key,departure.toISOString()).catch(e=>{if(e instanceof TransitousError && preferred!=="walk" && preferred!=="taxi")throw e;return null;}),computeDirections(from,to,"WALK",key).catch(()=>null),computeDirections(from,to,"DRIVE",key).catch(()=>null)]);
 const fallbackDistance=Math.round(distanceM(from,to)*1.3);
 const distance=transit?.distanceM||drive?.distanceM||fallbackDistance;
 const fallbackTransit=estimateStepFare("TRANSIT",distance,currency,"COMMUTER_TRAIN",to);
 const transitFare=transit?.fareEstimate??fallbackTransit;
 const taxiFare=drive?.fareEstimate??estimateStepFare("DRIVE",distance,currency,null,to);
 const free:Fare={amount:0,currency,source:"free"};
 const options={
  walk:{mode:"walk" as TravelMode,durationMin:Math.max(1,Math.ceil((walk?.durationSec??fallbackDistance/1.2)/60)),distanceM:walk?.distanceM??fallbackDistance,fare:free},
  transit:{mode:"transit" as TravelMode,durationMin:Math.max(1,Math.ceil((transit?.durationSec??distance/7+300)/60)),distanceM:distance,fare:transitFare},
  taxi:{mode:"taxi" as TravelMode,durationMin:Math.max(1,Math.ceil((drive?.durationSec??distance/8)/60)),distanceM:drive?.distanceM??distance,fare:taxiFare},
 };
 const mode:TravelMode=preferred==="walk"||preferred==="taxi"?preferred:walk&&walk.durationSec<=15*60?"walk":preferred==="transit"?"transit":transit?"transit":drive?"taxi":fallbackDistance<1200?"walk":"transit";
 const pick=options[mode];
 return {from,to,mode,durationMin:pick.durationMin,distanceM:pick.distanceM,cost:pick.fare.amount,fare:pick.fare,pricingVersion:3,routeAvailable:mode==="walk"?!!walk:mode==="taxi"?!!drive:!!transit,
  transfers:mode==="transit"?Math.max(0,(transit?.steps.filter(s=>s.transit).length??1)-1):0,
  lines:mode==="transit"?Array.from(new Set((transit?.steps??[]).flatMap(s=>s.transit?[s.transit.line]:[]))):[],
  steps:(mode==="transit"?transit?.steps:mode==="taxi"?drive?.steps:walk?.steps)?.map(s=>({mode:s.mode,line:s.transit?.line??null,distanceM:s.distanceM,fare:s.fare??{amount:null,currency,source:"unknown"}})),
  alternatives:Object.values(options).map(o=>({mode:o.mode,durationMin:o.durationMin,cost:o.fare.amount,fare:o.fare})),estimated:pick.fare.source==="estimate"||!transit,
 };
}
