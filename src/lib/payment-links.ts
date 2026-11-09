export function parsePaymentLink(provider: "toss" | "kakao", text: string): string | null {
  const value = text.trim().replace(/^(toss\.me|qr\.kakaopay\.com|link\.kakaopay\.com)\//i, "https://$1/");
  if (!value) return null;
  const match = value.match(/https?:\/\/[^\s<>"']+/i);
  if (match) {
    const url = new URL(match[0]);
    if (url.username || url.password) throw new Error("송금 앱에서 복사한 링크를 넣어 주세요.");
    if (provider === "toss" && url.hostname === "toss.me") {
      const id = decodeURIComponent(url.pathname.split("/").filter(Boolean)[0] ?? "");
      if (!id || !/^[A-Za-z0-9가-힣ぁ-んァ-ヶ一-龯._-]{1,80}$/.test(id)) throw new Error("토스 아이디를 확인해 주세요.");
      return id;
    }
    if (provider === "kakao" && ["qr.kakaopay.com", "link.kakaopay.com"].includes(url.hostname) && url.pathname !== "/") {
      url.protocol = "https:";
      return url.toString();
    }
    throw new Error(provider === "toss" ? "toss.me로 시작하는 내 송금 링크를 넣어 주세요." : "카카오페이에서 복사한 송금 링크를 넣어 주세요.");
  }
  if (!/^[A-Za-z0-9가-힣ぁ-んァ-ヶ一-龯._-]{1,100}$/.test(value)) throw new Error("공유 링크 전체 또는 송금 코드를 넣어 주세요.");
  return value;
}

/** 송금 앱 열기용 주소 (앱이 없으면 웹/스토어로) */
export const PAYMENT_APPS = {
  toss: {
    scheme: "supertoss://",
    web: "https://toss.im",
    ios: "https://apps.apple.com/kr/app/id839333328",
    android: "https://play.google.com/store/apps/details?id=viva.republica.toss",
  },
  kakao: {
    scheme: "kakaotalk://kakaopay/home",
    web: "https://www.kakaopay.com",
    ios: "https://apps.apple.com/kr/app/id362057947",
    android: "https://play.google.com/store/apps/details?id=com.kakao.talk",
  },
} as const;

/**
 * 앱 스킴으로 앱을 열고, 일정 시간 안에 화면이 숨겨지지 않으면(앱 미설치) 스토어/웹으로 보낸다.
 * 반환값: 앱이 열린 것으로 보이면 true
 */
export function openPaymentApp(provider: "toss" | "kakao", deepLink?: string): Promise<boolean> {
  const app = PAYMENT_APPS[provider];
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const mobile = /iPhone|iPad|iPod|Android/i.test(ua);
  if (!mobile) {
    window.open(deepLink && deepLink.startsWith("https://") ? deepLink : app.web, "_blank", "noopener");
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    let hidden = false;
    const onHide = () => {
      if (document.visibilityState === "hidden") hidden = true;
    };
    document.addEventListener("visibilitychange", onHide);
    window.location.href = deepLink ?? app.scheme;
    window.setTimeout(() => {
      document.removeEventListener("visibilitychange", onHide);
      if (!hidden) window.location.href = /Android/i.test(ua) ? app.android : app.ios;
      resolve(hidden);
    }, 1600);
  });
}

/** 송금 금액을 클립보드에 복사 (카카오페이 송금 코드는 금액을 미리 채울 수 없어서) */
export async function copyAmount(amount: number) {
  try {
    await navigator.clipboard.writeText(String(Math.round(amount)));
    return true;
  } catch {
    return false;
  }
}
