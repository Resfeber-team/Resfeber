export function parsePaymentLink(provider: "toss" | "kakao", text: string): string | null {
  const value = text.trim().replace(/^(toss\.me|qr\.kakaopay\.com|link\.kakaopay\.com)\//i, "https://$1/");
  if (!value) return null;
  if (value.length > 2048) throw new Error("송금 링크를 확인해 주세요.");
  const match = value.match(/https?:\/\/[^\s<>"']+/i);
  if (match) {
    let url: URL;
    try {
      url = new URL(match[0]);
    } catch {
      throw new Error("송금 링크를 확인해 주세요.");
    }
    if (url.username || url.password || url.port) throw new Error("송금 앱에서 복사한 링크를 넣어 주세요.");
    if (provider === "toss" && url.hostname === "toss.me") {
      const id = decodeURIComponent(url.pathname.split("/").filter(Boolean)[0] ?? "");
      if (!id || id === "." || id === ".." || !/^[A-Za-z0-9가-힣ぁ-んァ-ヶ一-龯._-]{1,80}$/.test(id)) throw new Error("토스 아이디를 확인해 주세요.");
      return id;
    }
    if (provider === "kakao" && ["qr.kakaopay.com", "link.kakaopay.com"].includes(url.hostname) && url.pathname !== "/") {
      url.protocol = "https:";
      return url.toString();
    }
    throw new Error(provider === "toss" ? "toss.me로 시작하는 내 송금 링크를 넣어 주세요." : "카카오페이에서 복사한 송금 링크를 넣어 주세요.");
  }
  if (value === "." || value === ".." || !/^[A-Za-z0-9가-힣ぁ-んァ-ヶ一-龯._-]{1,100}$/.test(value)) throw new Error("공유 링크 전체 또는 송금 코드를 넣어 주세요.");
  return value;
}

/** 송금 앱 열기용 주소 (앱이 없으면 웹/스토어로) */
export type PaymentApp = "toss" | "kakao" | "kb";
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
  kb: {
    scheme: "kbbank://",
    web: "https://obank.kbstar.com",
    ios: "https://apps.apple.com/kr/app/id373742138",
    android: "https://play.google.com/store/apps/details?id=com.kbstar.kbbank",
  },
} as const;

export const isMobile = () =>
  /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); // iPadOS 데스크톱 모드

/** 앱 스토어 주소 */
export function paymentStoreUrl(provider: PaymentApp) {
  return /Android/i.test(navigator.userAgent) ? PAYMENT_APPS[provider].android : PAYMENT_APPS[provider].ios;
}

/**
 * 송금 앱 열기. 반드시 탭 이벤트 안에서 바로(await 없이) 호출해야 iOS가 막지 않는다.
 * 앱이 없을 때를 대비한 설치 링크는 화면에 따로 보여준다.
 */
export function openPaymentApp(provider: PaymentApp) {
  const app = PAYMENT_APPS[provider];
  if (!isMobile()) {
    window.open(app.web, "_blank", "noopener,noreferrer");
    return;
  }
  // 앱이 열리면 이 페이지가 가려진다. 잠시 뒤에도 그대로 보이면 앱이 없는 것으로 보고 스토어로 보낸다.
  // (iOS 의 '앱에서 열기' 확인 창이 떠도 페이지가 blur 되므로 그때는 취소)
  let cancelled = false;
  const cancel = () => {
    cancelled = true;
  };
  window.addEventListener("blur", cancel, { once: true });
  window.addEventListener("pagehide", cancel, { once: true });
  document.addEventListener("visibilitychange", cancel, { once: true });
  window.setTimeout(() => {
    window.removeEventListener("blur", cancel);
    window.removeEventListener("pagehide", cancel);
    document.removeEventListener("visibilitychange", cancel);
    if (!cancelled && document.visibilityState === "visible" && document.hasFocus()) window.location.href = paymentStoreUrl(provider);
  }, 2000);
  window.location.href = app.scheme;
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

/** 토스 송금 링크가 받는 은행 이름 */
export const TOSS_BANKS = ["토스뱅크", "카카오뱅크", "국민", "신한", "우리", "하나", "농협", "기업", "케이뱅크", "SC제일", "우체국", "새마을", "신협", "수협", "부산", "대구", "경남", "광주", "전북", "제주", "산림", "저축은행"] as const;

/** 계좌번호 숫자만 6~20자리 */
export function normalizeAccount(value: string) {
  const digits = value.replace(/[^0-9]/g, "");
  return /^[0-9]{6,20}$/.test(digits) ? digits : null;
}

/** 휴대폰 번호 숫자만 (010·011·016~019, 10~11자리) */
export function normalizePhone(value: string) {
  const digits = value.replace(/[^0-9]/g, "");
  return /^01[016789][0-9]{7,8}$/.test(digits) ? digits : null;
}

/** 01012345678 → 010-1234-5678 */
export function formatPhone(digits: string) {
  return digits.length === 11 ? `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}` : `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

/** 토스뱅크 외화통장에서 주고받을 수 있는 통화 (엔화·달러 등 주요 통화만) */
export const TOSS_FX_CURRENCIES = ["JPY", "USD", "EUR", "GBP", "CNY", "HKD", "AUD", "CAD", "CHF", "SGD", "NZD", "THB", "VND"] as const;

/** 외화 보내기 통화 이름 */
export function fxCurrencyName(currency: string) {
  const names: Record<string, string> = { JPY: "엔화", USD: "달러", EUR: "유로", GBP: "파운드", CNY: "위안화", HKD: "홍콩달러", AUD: "호주달러", CAD: "캐나다달러", CHF: "스위스프랑", SGD: "싱가포르달러", NZD: "뉴질랜드달러", THB: "바트", VND: "동" };
  return names[currency] ?? currency;
}

/** 외화 금액을 송금 앱에 붙여 넣을 문자열로 (엔·동은 정수, 나머지는 소수 둘째 자리) */
export function fxAmountText(amount: number, currency: string) {
  return currency === "JPY" || currency === "VND" ? String(Math.round(amount)) : (Math.round(amount * 100) / 100).toFixed(2);
}

/** 계좌번호 가리기: 앞 3자리·뒤 3자리만 */
export function maskAccount(account: string) {
  return account.length <= 6 ? account : `${account.slice(0, 3)}${"•".repeat(Math.min(6, account.length - 6))}${account.slice(-3)}`;
}
