import { translateClient } from "@/lib/i18n/client";
export type NotifyPrefs = { departure: boolean; checkin: boolean; weather: boolean };
export const DEFAULT_NOTIFY_PREFS: NotifyPrefs = { departure: true, checkin: true, weather: true };

export function loadNotifyPrefs(): NotifyPrefs {
  try {
    const raw = localStorage.getItem("rf:notify");
    return raw ? { ...DEFAULT_NOTIFY_PREFS, ...JSON.parse(raw) } : DEFAULT_NOTIFY_PREFS;
  } catch {
    return DEFAULT_NOTIFY_PREFS;
  }
}

export function saveNotifyPrefs(p: NotifyPrefs) {
  try {
    localStorage.setItem("rf:notify", JSON.stringify(p));
  } catch {
    // 무시
  }
}

export function notificationsSupported() {
  return typeof window !== "undefined" && "Notification" in window;
}

/** 같은 알림은 한 번만 */
export async function notifyOnce(id: string, title: string, body: string, url?: string) {
  if (!notificationsSupported() || Notification.permission !== "granted") return;
  const key = `rf:notified:${id}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, new Date().toISOString());
  } catch {
    return;
  }
  title = translateClient(title);
  const options: NotificationOptions = { body: translateClient(body), icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", tag: id, data: { url } };
  const reg = await navigator.serviceWorker?.getRegistration();
  if (reg) await reg.showNotification(title, options);
  else new Notification(title, options);
}
