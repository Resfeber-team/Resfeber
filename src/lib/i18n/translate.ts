import type { Language } from "@/lib/i18n/locale";
import { translatePlaceWords } from "@/lib/i18n/place-words";
const decodeEntities = (value:string) => value.includes("&") ? value.replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g,"<").replace(/&gt;/g,">") : value;
const escape = (value:string) => value.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
export type Dictionary = Record<string,string>;
type Pattern = {regex:RegExp;value:string};
// 번역 사전은 필요한 언어만 등록한다 (한국어 사용자는 사전을 받지 않음)
const dictionaries: Partial<Record<Language, Dictionary>> = {};
const patterns: Partial<Record<Language, Pattern[]>> = {};
// 장소 이름 번역 (저장된 한국어 이름 → 현지·영문 이름). Google 장소 정보에서 받아 채운다
const placeNames: Partial<Record<Language, Dictionary>> = {};
export function registerPlaceNames(language:Language, entries:Dictionary){
  if(language==="ko")return false;
  const dict=(placeNames[language]??={});
  let changed=false;
  for(const [k,v] of Object.entries(entries)){const key=k.trim().replace(/\s+/g," ");if(key&&v&&dict[key]!==v){dict[key]=v;changed=true;}}
  return changed;
}
export function hasDictionary(language:Language){ return language==="ko"||Boolean(dictionaries[language]); }
export function registerDictionary(language:Language, entries:Dictionary){
  if(language==="ko"||dictionaries[language])return;
  const dict=Object.fromEntries(Object.entries(entries).map(([key,value])=>[decodeEntities(key),decodeEntities(value)]));
  dictionaries[language]=dict;
  patterns[language]=Object.entries(dict).filter(([key])=>/\{\d+\}/.test(key)).sort(([a],[b])=>b.replace(/\{\d+\}/g,"").length-a.replace(/\{\d+\}/g,"").length).map(([key,value])=>({regex:new RegExp("^"+key.split(/\{\d+\}/).map(escape).join("([\\s\\S]*?)")+"$"),value}));
}
/** 클라이언트에서 언어를 바꿀 때 사전을 따로 내려받는다 */
export async function loadDictionary(language:Language){
  if(hasDictionary(language))return;
  const mod = language==="en" ? await import("@/lib/i18n/en.json") : await import("@/lib/i18n/ja.json");
  registerDictionary(language,(mod.default ?? mod) as Dictionary);
}
export function translateValue<T>(value:T, language:Language):T {
  if(typeof value!=="string")return value;
  value = decodeEntities(value) as T;
  if(language==="ko"||!dictionaries[language]||!/[가-힣]/.test(value as string))return value;
  const key=(value as string).trim().replace(/\s+/g," ");
  const names=placeNames[language];
  if(names){
    if(names[key])return names[key] as T;
    // "장소 이름 (메모)"처럼 장소 이름 뒤에 덧붙인 제목은 앞부분만 바꾼다
    const m=/^(.+?)\s*([(（·-].*)$/.exec(key);
    if(m&&names[m[1].trim()])return `${names[m[1].trim()]} ${m[2]}` as T;
  }
  const date = localizeDate(key, language);
  const pad = (output:string) => ((value as string).match(/^\s*/)?.[0] ?? "") + output + ((value as string).match(/\s*$/)?.[0] ?? "");
  if (date !== key) return pad(date) as T;
  const exact=dictionaries[language]?.[key];
  if(exact)return pad(exact) as T;
  const placeWords=translatePlaceWords(key, language);
  if(placeWords)return pad(placeWords) as T;
  for(const pattern of patterns[language]??[]){const match=pattern.regex.exec(key);if(match)return pad(pattern.value.replace(/\{(\d+)\}/g,(_,i)=>translateValue(match[Number(i)+1]??"",language))) as T;}
  const parts = key.split(/( · | → | \| |\n)/);
  if(parts.length > 1) return pad(parts.map((part,index)=>index%2?part:translateValue(part,language)).join("")) as T;
  return value;
}

function localizeDate(value:string, language:Language):string {
  const compact = /^([\d,]+(?:\.\d+)?)만$/.exec(value);
  if(compact) return language === "en" ? new Intl.NumberFormat("en",{notation:"compact",maximumFractionDigits:1}).format(Number(compact[1].replace(/,/g,""))*10000) : `${compact[1]}万`;
  const weekdays = language === "en" ? ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"] : ["日","月","火","水","木","金","土"];
  const days = ["일","월","화","수","목","금","토"];
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  // "토"처럼 요일 한 글자만 있으면 요일로
  if (/^[일월화수목금토]$/.test(value)) return weekdays[days.indexOf(value)];
  if (/^(?:\d+[.\/년월일 :()-]*|[일월화수목금토]요일|오전|오후|[일월화수목금토]|\s)+$/.test(value)) {
    let output=value.replace(/([일월화수목금토])요일/g,(_,d)=>weekdays[days.indexOf(d)]).replace(/\(([일월화수목금토])\)/g,(_,d)=>"("+weekdays[days.indexOf(d)]+")");
    if(language === "en") output=output.replace(/(\d+)월\s*(\d+)일/g,(_,m,d)=>(months[Number(m)-1]??m)+" "+d).replace(/(\d+)년/g,"$1").replace(/오전/g,"AM").replace(/오후/g,"PM");
    else output=output.replace(/(\d+)월/g,"$1月").replace(/(\d+)일/g,"$1日").replace(/(\d+)년/g,"$1年").replace(/오전/g,"午前").replace(/오후/g,"午後");
    return output;
  }
  const duration=/^(약 |거의 |일 분 미만|)(\d+)?(초|분|시간|일|개월|년)( 전| 후)?$/.exec(value);
  if(duration){const n=Number(duration[2]??1);const units=language === "en"?{초:"second",분:"minute",시간:"hour",일:"day",개월:"month",년:"year"}:{초:"秒",분:"分",시간:"時間",일:"日",개월:"か月",년:"年"};const unit=units[duration[3] as keyof typeof units];return language === "en"?`${duration[1]?"about ":""}${n} ${unit}${n===1?"":"s"}${duration[4]===" 전"?" ago":duration[4]===" 후"?" from now":""}`:`${duration[1]?"約":""}${n}${unit}${duration[4]===" 전"?"前":duration[4]===" 후"?"後":""}`;}
  return value;
}
