"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Sparkles } from "@/components/icons";
import { useTrip } from "@/components/trip/trip-provider";
import { useAssistantAvailable } from "@/hooks/use-assistant";
export function AssistantLauncher() {
    const translateUI = useTranslation();
    const { trip } = useTrip();
    const available = useAssistantAvailable();
    return available ? <Button asChild variant="soft"><Link href={`/trips/${trip.id}/assistant`}><Sparkles />{translateUI("여행 비서")}</Link></Button> : null;
}
