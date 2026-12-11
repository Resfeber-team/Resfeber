"use client";
import { createContext,useCallback,useContext,useEffect,useState } from "react";
import { isLanguage,type Language } from "@/lib/i18n/locale";
import { loadDictionary, registerDictionary, translateValue, type Dictionary } from "@/lib/i18n/translate";
const LanguageContext=createContext<{language:Language;setLanguage:(value:Language)=>void;names:number;bumpNames:()=>void}>({language:"ko",setLanguage:()=>{},names:0,bumpNames:()=>{}});
export function LanguageProvider({initialLanguage,dictionary,children}:{initialLanguage:Language;dictionary?:Dictionary|null;children:React.ReactNode}){
 // 서버가 함께 보낸 사전을 첫 렌더 전에 등록해 서버 HTML 과 같은 문구로 하이드레이션한다
 useState(()=>{if(dictionary&&initialLanguage!=="ko")registerDictionary(initialLanguage,dictionary);return null;});
 const [language,setLanguageState]=useState(initialLanguage);
 // 장소 이름 번역이 새로 들어오면 올려서 번역을 쓰는 화면을 다시 그린다
 const [names,setNames]=useState(0);
 const bumpNames=useCallback(()=>setNames((n)=>n+1),[]);
 const setLanguage=useCallback((value:Language)=>{if(!isLanguage(value))return;void loadDictionary(value).then(()=>{setLanguageState(value);document.documentElement.lang=value;document.cookie=`rf-language=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol==="https:"?"; Secure":""}`;try{localStorage.setItem("rf:language",value);}catch{}});},[]);
 useEffect(()=>{try{const saved=localStorage.getItem("rf:language");if(isLanguage(saved)&&saved!==initialLanguage)setLanguage(saved);}catch{}},[setLanguage,initialLanguage]);
 useEffect(()=>{document.documentElement.lang=language;},[language]);
 return <LanguageContext.Provider value={{language,setLanguage,names,bumpNames}}>{children}</LanguageContext.Provider>;
}
export function useLanguage(){return useContext(LanguageContext);}
// eslint-disable-next-line react-hooks/exhaustive-deps -- names 가 바뀌면 같은 문자열도 다시 번역해야 한다
export function useTranslation(){const {language,names}=useLanguage();return useCallback(<T,>(value:T)=>translateValue(value,language),[language,names]);}
