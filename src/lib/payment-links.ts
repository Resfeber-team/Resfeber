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

export const isMobile = () =>
  /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); // iPadOS 데스크톱 모드

/** 앱 스토어 주소 */
export function paymentStoreUrl(provider: "toss" | "kakao") {
  return /Android/i.test(navigator.userAgent) ? PAYMENT_APPS[provider].android : PAYMENT_APPS[provider].ios;
}

/**
 * 송금 앱 열기. 반드시 탭 이벤트 안에서 바로(await 없이) 호출해야 iOS가 막지 않는다.
 * 앱이 없을 때를 대비한 설치 링크는 화면에 따로 보여준다.
 */
export function openPaymentApp(provider: "toss" | "kakao") {
  const app = PAYMENT_APPS[provider];
  if (isMobile()) window.location.href = app.scheme;
  else window.open(app.web, "_blank", "noopener,noreferrer");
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

/** 계좌번호 가리기: 앞 3자리·뒤 3자리만 */
export function maskAccount(account: string) {
  return account.length <= 6 ? account : `${account.slice(0, 3)}${"•".repeat(Math.min(6, account.length - 6))}${account.slice(-3)}`;
}
