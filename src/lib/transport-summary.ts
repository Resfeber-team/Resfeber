import type { PassComparison, TransportLeg } from "@/types/db";

const MODE_LABEL = { walk: "도보", transit: "대중교통", taxi: "택시" } as const;

function money(v: number, currency: string) {
  const symbol: Record<string, string> = { JPY: "¥", KRW: "₩", USD: "$", EUR: "€", TWD: "NT$", THB: "฿" };
  return `${symbol[currency] ?? currency + " "}${Math.round(v).toLocaleString("ko-KR")}`;
}

/** 규칙 기반 요약 (LLM 미설정 시 사용) */
export function templateSummary(legs: TransportLeg[], total: number, currency: string, passes: PassComparison[], translateServer:(value:string)=>string=(value)=>value) {
  if (legs.length === 0) return "이동 구간이 없어요. 일정에 장소를 2곳 이상 연결해 보세요.";
  const minutes = legs.reduce((s, l) => s + l.durationMin, 0);
  const counts = legs.reduce<Record<string, number>>((acc, l) => ({ ...acc, [l.mode]: (acc[l.mode] ?? 0) + 1 }), {});
  const modeText = Object.entries(counts)
    .map(([m, n]) => translateServer(`${translateServer(MODE_LABEL[m as keyof typeof MODE_LABEL])} ${n}구간`))
    .join(", ");
  const longest = [...legs].sort((a, b) => b.durationMin - a.durationMin)[0];
  const best = passes.filter((p) => p.saving > 0).sort((a, b) => b.saving - a.saving)[0];
  const lines = [
    translateServer(`총 ${legs.length}구간, 이동 약 ${minutes}분에 교통비 ${money(total, currency)}예요 (${modeText}).`),
    translateServer(`가장 긴 이동은 ${longest.from.name} → ${longest.to.name} (${longest.durationMin}분, ${translateServer(MODE_LABEL[longest.mode])}).`),
  ];
  if (best) lines.push(translateServer(`${best.name}(${money(best.price, best.currency)})을 쓰면 ${money(best.saving, best.currency)} 아낄 수 있어요.`));
  else if (passes.length) lines.push(translateServer("오늘 일정에는 1일권보다 개별 승차가 더 저렴해요."));
  return lines.join(" ");
}
