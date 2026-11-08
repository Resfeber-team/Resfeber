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
