import { isLanguage, type Language } from "@/lib/i18n/locale";
import { translateValue } from "@/lib/i18n/translate";
export function getClientLanguage(): Language {
  const value = typeof document === "undefined" ? "ko" : document.documentElement.lang;
  return isLanguage(value) ? value : "ko";
}
export function translateClient<T>(value:T):T { return translateValue(value,getClientLanguage()); }
