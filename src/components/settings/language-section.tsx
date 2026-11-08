"use client";
import { useTranslation } from "@/components/i18n/language-provider";

import { Card } from "@/components/ui/card";
import { useLanguage } from "@/components/i18n/language-provider";
import { LANGUAGES, LANGUAGE_NAMES } from "@/lib/i18n/locale";
export function LanguageSection() { const translateUI = useTranslation(); const { language, setLanguage } = useLanguage();  return <Card><h2 className="font-bold">{translateUI("언어")}</h2><p className="mb-3 mt-1 text-xs text-ink-muted">{translateUI("화면 표시와 여행 비서의 답변 언어를 바꿔요.")}</p><div className="grid grid-cols-3 gap-2">{translateUI(LANGUAGES.map(value => <button type="button" key={value} lang={value} aria-pressed={language === value} onClick={() => { if(value !== language) { setLanguage(value); window.location.reload(); } }} className={`min-h-12 rounded-xl border text-sm font-semibold ${language === value ? "border-primary bg-primary/10 text-primary" : "border-border"}`}>{LANGUAGE_NAMES[value]}</button>))}</div></Card>; }
