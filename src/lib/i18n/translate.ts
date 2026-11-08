import en from "@/lib/i18n/en.json";
import ja from "@/lib/i18n/ja.json";
import type { Language } from "@/lib/i18n/locale";
const decodeEntities = (value:string) => value.replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g,"<").replace(/&gt;/g,">");
const dictionaries: Record<string, Record<string,string>> = Object.fromEntries(Object.entries({en,ja}).map(([language,entries]) => [language,Object.fromEntries(Object.entries(entries).map(([key,value])=>[decodeEntities(key),decodeEntities(value)]))]));
const escape = (value:string) => value.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const patterns = Object.fromEntries(Object.entries(dictionaries).map(([language,entries])=>[language,Object.entries(entries).filter(([key])=>/\{\d+\}/.test(key)).sort(([a],[b])=>b.replace(/\{\d+\}/g,"").length-a.replace(/\{\d+\}/g,"").length).map(([key,value])=>({regex:new RegExp("^"+key.split(/\{\d+\}/).map(escape).join("([\\s\\S]*?)")+"$"),value}))]));
export function translateValue<T>(value:T, language:Language):T {
  if(typeof value!=="string")return value;
  value = decodeEntities(value) as T;
  if(language==="ko"||!/[가-힣]/.test(value as string))return value;
  const key=(value as string).trim().replace(/\s+/g," ");
  const date = localizeDate(key, language);
  const pad = (output:string) => ((value as string).match(/^\s*/)?.[0] ?? "") + output + ((value as string).match(/\s*$/)?.[0] ?? "");
  if (date !== key) return pad(date) as T;
  const exact=dictionaries[language]?.[key];
  if(exact)return pad(exact) as T;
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
