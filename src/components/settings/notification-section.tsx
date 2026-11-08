"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useState } from "react";
import { Bell } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { DEFAULT_NOTIFY_PREFS, loadNotifyPrefs, notificationsSupported, saveNotifyPrefs, type NotifyPrefs } from "@/lib/notify";
const ITEMS: {
    key: keyof NotifyPrefs;
    label: string;
    desc: string;
}[] = [
    { key: "departure", label: "출발 전 알림", desc: "항공편 출발 24시간·3시간 전" },
    { key: "checkin", label: "체크인 알림", desc: "숙소 체크인 2시간 전" },
    { key: "weather", label: "날씨 알림", desc: "다음 날 비·눈 예보" },
];
export function NotificationSection() {
    const translateUI = useTranslation();
    const [prefs, setPrefs] = useState<NotifyPrefs>(DEFAULT_NOTIFY_PREFS);
    const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
    useEffect(() => {
        setPrefs(loadNotifyPrefs());
        setPermission(notificationsSupported() ? Notification.permission : "unsupported");
    }, []);
    const update = (key: keyof NotifyPrefs, value: boolean) => {
        const next = { ...prefs, [key]: value };
        setPrefs(next);
        saveNotifyPrefs(next);
    };
    const request = async () => {
        const result = await Notification.requestPermission();
        setPermission(result);
        if (result === "granted")
            toast.success(translateUI("알림을 켰어요."));
        else
            toast.error(translateUI("알림 권한이 허용되지 않았어요."));
    };
    return (<Card className="flex flex-col gap-2">
      {translateUI(permission === "unsupported" ? (<p className="text-sm text-ink-muted">{translateUI("이 브라우저는 알림을 지원하지 않아요. 홈 화면에 추가한 뒤 다시 시도해 주세요.")}</p>) : permission !== "granted" ? (<Button variant="soft" onClick={request} disabled={permission === "denied"}>
          <Bell />
          {translateUI(permission === "denied" ? "브라우저 설정에서 알림을 허용해 주세요" : "알림 허용하기")}
        </Button>) : null)}
      {translateUI(ITEMS.map((it) => (<label key={it.key} className="flex min-h-touch items-center gap-3">
          <span className="flex-1">
            <span className="block font-semibold">{translateUI(it.label)}</span>
            <span className="block text-xs text-ink-muted">{translateUI(it.desc)}</span>
          </span>
          <Switch checked={prefs[it.key]} onCheckedChange={(v) => update(it.key, v)} aria-label={translateUI(it.label)} disabled={permission !== "granted"}/>
        </label>)))}
    </Card>);
}
