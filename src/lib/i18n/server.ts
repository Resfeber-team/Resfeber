import "server-only";
import { cookies } from "next/headers";
import { isLanguage, type Language } from "@/lib/i18n/locale";
import en from "@/lib/i18n/en.json";
import ja from "@/lib/i18n/ja.json";
import { registerDictionary, translateValue, type Dictionary } from "@/lib/i18n/translate";
// 서버는 모든 사전을 바로 쓴다 (클라이언트 번들에는 포함되지 않음)
registerDictionary("en", en as Dictionary);
registerDictionary("ja", ja as Dictionary);
/** 한국어가 아닌 사용자에게만 내려줄 사전 */
export function serverDictionary(language: Language): Dictionary | null { return language === "en" ? (en as Dictionary) : language === "ja" ? (ja as Dictionary) : null; }
export function getServerLanguage():Language { const value=cookies().get("rf-language")?.value; return isLanguage(value)?value:"ko"; }
export function translateServer<T>(value:T):T { return translateValue(value,getServerLanguage()); }
export function responseLanguage() { const language=getServerLanguage();return language==="en"?"Write all user-facing explanations in English. Keep proper names and local-language phrases intact.":language==="ja"?"ユーザー向けの説明はすべて日本語で書いてください。固有名詞と現地語のフレーズは原文を保ってください。":"사용자에게 보여주는 설명은 한국어로 작성해."; }
