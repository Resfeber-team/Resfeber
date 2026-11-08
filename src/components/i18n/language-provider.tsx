"use client";
import { createContext,useCallback,useContext,useEffect,useState } from "react";
import { isLanguage,type Language } from "@/lib/i18n/locale";
import { translateValue } from "@/lib/i18n/translate";
const LanguageContext=createContext<{language:Language;setLanguage:(value:Language)=>void}>({language:"ko",setLanguage:()=>{}});
export function LanguageProvider({initialLanguage,children}:{initialLanguage:Language;children:React.ReactNode}){
 const [language,setLanguageState]=useState(initialLanguage);
 const setLanguage=useCallback((value:Language)=>{if(!isLanguage(value))return;setLanguageState(value);document.documentElement.lang=value;document.cookie=`rf-language=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol==="https:"?"; Secure":""}`;try{localStorage.setItem("rf:language",value);}catch{}},[]);
 useEffect(()=>{try{const saved=localStorage.getItem("rf:language");if(isLanguage(saved))setLanguage(saved);}catch{}},[setLanguage]);
 useEffect(()=>{document.documentElement.lang=language;},[language]);
 return <LanguageContext.Provider value={{language,setLanguage}}>{children}</LanguageContext.Provider>;
}
export function useLanguage(){return useContext(LanguageContext);}
export function useTranslation(){const {language}=useLanguage();return useCallback(<T,>(value:T)=>translateValue(value,language),[language]);}
