export const LANGUAGES = ["ko", "en", "ja"] as const;
export type Language = typeof LANGUAGES[number];
export function isLanguage(value: unknown): value is Language { return value === "ko" || value === "en" || value === "ja"; }
export const LANGUAGE_NAMES = { ko: "한국어", en: "English", ja: "日本語" };
