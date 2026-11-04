import "server-only";
import type { PassComparison, TransportLeg } from "@/types/db";

const MODE_LABEL = { walk: "도보", transit: "대중교통", taxi: "택시" } as const;

function money(v: number, currency: string) {
  const symbol: Record<string, string> = { JPY: "¥", KRW: "₩", USD: "$", EUR: "€", TWD: "NT$", THB: "฿" };
  return `${symbol[currency] ?? currency + " "}${Math.round(v).toLocaleString("ko-KR")}`;
}

/** 규칙 기반 요약 (LLM 미설정 시 사용) */
export function templateSummary(legs: TransportLeg[], total: number, currency: string, passes: PassComparison[]) {
  if (legs.length === 0) return "이동 구간이 없어요. 일정에 장소를 2곳 이상 연결해 보세요.";
  const minutes = legs.reduce((s, l) => s + l.durationMin, 0);
  const counts = legs.reduce<Record<string, number>>((acc, l) => ({ ...acc, [l.mode]: (acc[l.mode] ?? 0) + 1 }), {});
  const modeText = Object.entries(counts)
    .map(([m, n]) => `${MODE_LABEL[m as keyof typeof MODE_LABEL]} ${n}구간`)
    .join(", ");
  const longest = [...legs].sort((a, b) => b.durationMin - a.durationMin)[0];
  const best = passes.filter((p) => p.saving > 0).sort((a, b) => b.saving - a.saving)[0];
  const lines = [
    `총 ${legs.length}구간, 이동 약 ${minutes}분에 교통비 ${money(total, currency)}예요 (${modeText}).`,
    `가장 긴 이동은 ${longest.from.name} → ${longest.to.name} (${longest.durationMin}분, ${MODE_LABEL[longest.mode]}).`,
  ];
  if (best) lines.push(`${best.name}(${money(best.price, best.currency)})을 쓰면 ${money(best.saving, best.currency)} 아낄 수 있어요.`);
  else if (passes.length) lines.push("오늘 일정에는 1일권보다 개별 승차가 더 저렴해요.");
  return lines.join(" ");
}

/** OpenAI 호환 Chat Completions 엔드포인트로 자연어 요약 생성 */
export async function llmSummary(legs: TransportLeg[], total: number, currency: string, passes: PassComparison[], fallback: string) {
  const baseUrl = process.env.LLM_API_BASE_URL;
  const apiKey = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL;
  if (!baseUrl || !apiKey || !model || legs.length === 0) return fallback;

  const facts = {
    currency,
    total,
    legs: legs.map((l) => ({
      from: l.from.name,
      to: l.to.name,
      mode: MODE_LABEL[l.mode],
      minutes: l.durationMin,
      cost: l.cost,
      transfers: l.transfers,
      lines: l.lines,
    })),
    passes: passes.map((p) => ({ name: p.name, price: p.price, saving: p.saving })),
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        max_tokens: 300,
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content:
              "너는 여행 교통 도우미야. 주어진 JSON 사실만 사용해서 하루 이동 경로와 교통비를 한국어 2~3문장으로 친근하게 요약해. 금액은 통화 기호와 함께 쓰고, 교통 패스가 이득이면 꼭 언급해. 사실에 없는 정보는 지어내지 마.",
          },
          { role: "user", content: JSON.stringify(facts) },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return fallback;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return data.choices?.[0]?.message?.content?.trim() || fallback;
  } catch {
    return fallback;
  }
}
