"use client";
import { useEffect, useState } from "react";
import { useMapsLibrary } from "@vis.gl/react-google-maps";
import { useLanguage } from "@/components/i18n/language-provider";
import type { Period } from "@/lib/opening-hours";
export type PlaceReview = { author:string; authorURI:string|null; rating:number|null; text:string; relativeTime:string; uri:string|null };
export type PlaceDetails = {
  unavailable?:boolean; name:string|null; address:string|null; periods:Period[]|null; weekdayDescriptions:string[]; utcOffsetMinutes:number|null;
  businessStatus:string|null; rating:number|null; userRatingCount:number|null;
  googleMapsURI:string|null; websiteURI:string|null; phone:string|null; photos:string[]; thumbnails:string[];
  photoAuthors:{name:string;uri:string|null}[][]; reviews:PlaceReview[];
};
const cache = new Map<string,{at:number; promise:Promise<PlaceDetails>}>();
const empty:PlaceDetails={name:null,address:null,periods:null,weekdayDescriptions:[],utcOffsetMinutes:null,businessStatus:null,rating:null,userRatingCount:null,googleMapsURI:null,websiteURI:null,phone:null,photos:[],thumbnails:[],photoAuthors:[],reviews:[]};
export function usePlaceDetails(placeId:string|null|undefined,opts:{photos?:boolean;attempt?:number;reviews?:boolean}={}) {
  const places=useMapsLibrary("places"); const {language}=useLanguage();
  const [state,setState]=useState<{key:string;value:PlaceDetails}|null>(null);
  const photos=opts.photos??true, reviews=opts.reviews??photos;
  const key=`${language}:${placeId}:${photos}:${reviews}`;
  useEffect(()=>{
    if(!places||!placeId)return;
    let alive=true;
    if(opts.attempt)cache.delete(key);
    let entry=cache.get(key);
    if(!entry||Date.now()-entry.at>15*60_000){
      const place=new places.Place({id:placeId,requestedLanguage:language});
      const fields=["displayName","formattedAddress","regularOpeningHours","utcOffsetMinutes","businessStatus","rating","userRatingCount","googleMapsURI","websiteURI","nationalPhoneNumber"];
      if(photos)fields.push("photos");if(reviews)fields.push("reviews");
      entry={at:Date.now(),promise:place.fetchFields({fields}).then(({place:p})=>({
        name:p.displayName??null,address:p.formattedAddress??null,
        periods:(p.regularOpeningHours?.periods as unknown as Period[])??null,
        weekdayDescriptions:p.regularOpeningHours?.weekdayDescriptions??[],utcOffsetMinutes:p.utcOffsetMinutes??null,
        businessStatus:p.businessStatus??null,rating:p.rating??null,userRatingCount:p.userRatingCount??null,
        googleMapsURI:p.googleMapsURI??null,websiteURI:p.websiteURI??null,phone:p.nationalPhoneNumber??null,
        photos:photos?(p.photos??[]).slice(0,10).map(ph=>ph.getURI({maxWidth:1200})):[],
        thumbnails:photos?(p.photos??[]).slice(0,10).map(ph=>ph.getURI({maxWidth:360})):[],
        photoAuthors:photos?(p.photos??[]).slice(0,10).map(ph=>(ph.authorAttributions??[]).map(a=>({name:a.displayName??"",uri:a.uri??null}))):[],
        reviews:reviews?(p.reviews??[]).map(r=>({author:r.authorAttribution?.displayName??"Google",authorURI:r.authorAttribution?.uri??null,rating:r.rating??null,text:r.text??"",relativeTime:r.relativePublishTimeDescription??"",uri:r.googleMapsURI??null})):[],
      })).catch(()=>{cache.delete(key);return {...empty,unavailable:true};})};
      cache.set(key,entry);
      if(cache.size>80)cache.delete(cache.keys().next().value!);
    }
    entry.promise.then(value=>{if(alive)setState({key,value});});
    return ()=>{alive=false;};
  },[places,placeId,photos,reviews,language,key,opts.attempt]);
  return state?.key===key?state.value:null;
}
