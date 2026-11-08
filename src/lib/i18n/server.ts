import "server-only";
import { cookies } from "next/headers";
import { isLanguage, type Language } from "@/lib/i18n/locale";
import { translateValue } from "@/lib/i18n/translate";
export function getServerLanguage():Language { const value=cookies().get("rf-language")?.value; return isLanguage(value)?value:"ko"; }
export function translateServer<T>(value:T):T { return translateValue(value,getServerLanguage()); }
export function responseLanguage() { const language=getServerLanguage();return language==="en"?"Write all user-facing explanations in English. Keep proper names and local-language phrases intact.":language==="ja"?"ユーザー向けの説明はすべて日本語で書いてください。固有名詞と現地語のフレーズは原文を保ってください。":"사용자에게 보여주는 설명은 한국어로 작성해."; }
