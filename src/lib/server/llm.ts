import "server-only";
import { responseLanguage } from "@/lib/i18n/server";
import Anthropic from "@anthropic-ai/sdk";

/**
 * LLM 공용 클라이언트
 * - LLM_BASE_URL: Messages API 호환 엔드포인트 (프록시)
 * - LLM_API_KEY: 키
 * - LLM_MODEL: 품질이 중요한 작업용 모델 ID
 * - LLM_FAST_MODEL: 빠른 응답·대량 처리용 모델 ID (없으면 LLM_MODEL)
 */
let client: Anthropic | null = null;

export function isLlmConfigured() {
  return Boolean(process.env.LLM_API_KEY && process.env.LLM_MODEL);
}

export function llm() {
  if (!isLlmConfigured()) throw new LlmUnavailableError();
  if (!client) {
    client = new Anthropic({
      apiKey: process.env.LLM_API_KEY,
      baseURL: process.env.LLM_BASE_URL || undefined,
      maxRetries: 1,
      timeout: 60_000,
    });
  }
  return client;
}

export const models = {
  get smart() {
    return process.env.LLM_MODEL ?? "";
  },
  get fast() {
    return process.env.LLM_FAST_MODEL || process.env.LLM_MODEL || "";
  },
};

export class LlmUnavailableError extends Error {
  constructor() {
    super("LLM이 설정되지 않았어요.");
  }
}

export function textOf(message: Anthropic.Message) {
  return message.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

/** JSON 스키마로 응답 형식을 고정해 받는다 */
export async function generateJson<T>(opts: {
  schema: Record<string, unknown>;
  system: string;
  content: Anthropic.MessageParam["content"];
  fast?: boolean;
  maxTokens?: number;
  signal?: AbortSignal;
}): Promise<T> {
  const res = await llm().messages.create(
    {
      model: opts.fast ? models.fast : models.smart,
      max_tokens: opts.maxTokens ?? 4000,
      system: `${opts.system}\n\n${responseLanguage()}`,
      messages: [{ role: "user", content: opts.content }],
      output_config: { format: { type: "json_schema", schema: opts.schema } },
    },
    { signal: opts.signal },
  );
  if (res.stop_reason === "refusal") throw new Error("요청을 처리할 수 없어요.");
  if (res.stop_reason === "max_tokens") throw new Error("답변이 너무 길어 중단됐어요. 범위를 줄여 다시 시도해 주세요.");
  const text = textOf(res);
  try {
    return JSON.parse(text) as T;
  } catch {
    // 코드 블록 등으로 감싸진 경우 대비
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("응답 형식이 올바르지 않아요.");
    return JSON.parse(m[0]) as T;
  }
}

/** 사용자별 LLM 호출 예산 (인스턴스 단위, 10분 40회) */
const budgets = new Map<string, { start: number; used: number }>();
export function takeLlmBudget(userId: string, cost = 1) {
  const now = Date.now();
  const b = budgets.get(userId);
  if (!b || now - b.start > 10 * 60e3) {
    budgets.set(userId, { start: now, used: cost });
    return true;
  }
  if (b.used + cost > 40) return false;
  b.used += cost;
  return true;
}
