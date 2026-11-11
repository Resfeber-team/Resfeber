"use client";
import { createContext,useCallback,useContext,useEffect,useState } from "react";
import { isLanguage,type Language } from "@/lib/i18n/locale";
import { loadDictionary, registerDictionary, translateValue, type Dictionary } from "@/lib/i18n/translate";
const LanguageContext=createContext<{language:Language;setLanguage:(value:Language)=>void}>({language:"ko",setLanguage:()=>{}});
export function LanguageProvider({initialLanguage,dictionary,children}:{initialLanguage:Language;dictionary?:Dictionary|null;children:React.ReactNode}){
 // 서버가 함께 보낸 사전을 첫 렌더 전에 등록해 서버 HTML 과 같은 문구로 하이드레이션한다
 useState(()=>{if(dictionary&&initialLanguage!=="ko")registerDictionary(initialLanguage,dictionary);return null;});
 const [language,setLanguageState]=useState(initialLanguage);
 const setLanguage=useCallback((value:Language)=>{if(!isLanguage(value))return;void loadDictionary(value).then(()=>{setLanguageState(value);document.documentElement.lang=value;document.cookie=`rf-language=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol==="https:"?"; Secure":""}`;try{localStorage.setItem("rf:language",value);}catch{}});},[]);
 useEffect(()=>{try{const saved=localStorage.getItem("rf:language");if(isLanguage(saved)&&saved!==initialLanguage)setLanguage(saved);}catch{}},[setLanguage,initialLanguage]);
 useEffect(()=>{document.documentElement.lang=language;},[language]);
 return <LanguageContext.Provider value={{language,setLanguage}}>{children}</LanguageContext.Provider>;
}
export function useLanguage(){return useContext(LanguageContext);}
export function useTranslation(){const {language}=useLanguage();return useCallback(<T,>(value:T)=>translateValue(value,language),[language]);}
