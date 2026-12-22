import {
  createGoogleGenerativeAI,
  type GoogleLanguageModelOptions,
} from "@ai-sdk/google";
import {
  APICallError,
  NoObjectGeneratedError,
  RetryError,
  generateText,
  Output,
  type UserModelMessage,
} from "ai";
import type { z } from "zod";
import { runOpenRouterStructuredOutput } from "@/lib/ai/openrouter-client";
import {
  detectUnaccentedVietnameseFields,
  VIETNAMESE_DIACRITICS_RULE,
} from "@/lib/ai/vietnamese-guard";
import {
  DEFAULT_GEMINI_MODEL,
  getGeminiApiKey,
  getGeminiModel,
  getGeminiThinkingLevel,
  getOpenRouterApiKey,
  normalizeGeminiModelId,
  type GeminiThinkingLevel,
} from "@/lib/env";

const FALLBACK_GEMINI_MODELS = [
  "gemini-4-hydrogen",
  "gemini-3.5-flash",
  "gemini-4-carbon",
  "gemini-3.5-flash-lite",
  "gemini-4-argon",
  "gemini-3.8-flash",
] as const;

const WAVE2_RECOVERY_MODELS = [
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
] as const;

const COOLDOWN_MS = 90_000;
const TEXT_ATTEMPT_TIMEOUT_MS = 45_000;
const MULTIMODAL_ATTEMPT_TIMEOUT_MS = 65_000;
const GEMINI_FAILOVER_BUDGET_MS = 95_000;
const WAVE2_BUDGET_MS = 35_000;

function hasBinaryAttachments(messages: UserModelMessage[]): boolean {
  for (const msg of messages) {
    if (!Array.isArray(msg.content)) continue;
    for (const part of msg.content) {
      if (part.type === "file" || part.type === "image") {
        return true;
      }
    }
  }
  return false;
}

/** Lưu thời điểm hết cooldown trong bộ nhớ để các bước nối tiếp né model đang 503/quá tải. */
const modelCooldownUntil = new Map<string, number>();

interface ErrorDetails {
  message: string;
  statusCode?: number;
  isNoObjectError: boolean;
}

function unwrapError(err: unknown): unknown {
  let current = err;
  for (let depth = 0; depth < 4; depth += 1) {
    if (!RetryError.isInstance(current)) break;
    const inner =
      current.lastError ?? current.errors[current.errors.length - 1];
    if (!inner || inner === current) break;
    current = inner;
  }
  return current;
}

function extractErrorDetails(err: unknown): ErrorDetails {
  const outerMessage = err instanceof Error ? err.message : String(err);
  const unwrapped = unwrapError(err);

  if (APICallError.isInstance(unwrapped)) {
    const bodyText = unwrapped.responseBody?.trim();
    const combined = bodyText
      ? `${unwrapped.message} (${bodyText})`
      : unwrapped.message;
    return {
      message: combined || outerMessage,
      statusCode: unwrapped.statusCode,
      isNoObjectError: false,
    };
  }

  if (
    NoObjectGeneratedError.isInstance(err) ||
    NoObjectGeneratedError.isInstance(unwrapped)
  ) {
    const msg = unwrapped instanceof Error ? unwrapped.message : outerMessage;
    return {
      message: msg,
      isNoObjectError: true,
    };
  }

  if (unwrapped instanceof Error) {
    return {
      message: unwrapped.message || outerMessage,
      isNoObjectError: false,
    };
  }

  return {
    message: outerMessage,
    isNoObjectError: false,
  };
}

function isAuthError(message: string, statusCode?: number): boolean {
  if (statusCode === 401 || statusCode === 403) return true;
  return /api[_ ]?key|unauthenticated|permission denied|401|403/i.test(message);
}

function isQuotaOrRateError(message: string, statusCode?: number): boolean {
  if (statusCode === 429) return true;
  return /quota|resource_exhausted|rate limit|too many requests|429/i.test(
    message
  );
}

function isHighDemandOrTransientError(
  message: string,
  statusCode?: number
): boolean {
  if (
    statusCode === 408 ||
    statusCode === 429 ||
    statusCode === 500 ||
    statusCode === 502 ||
    statusCode === 503 ||
    statusCode === 504
  ) {
    return true;
  }
  return /high demand|overloaded|temporarily|try again later|unavailable|resource_exhausted|rate limit|too many requests|quota|deadline|timed out|timeout|aborted|internal error|service unavailable|bad gateway|gateway timeout|fetch failed|econnreset|etimedout|socket/i.test(
    message
  );
}

function isModelUnavailableError(message: string, statusCode?: number): boolean {
  if (statusCode === 404) return true;
  return /no longer available|not found|is not supported|deprecated|unknown model|invalid model/i.test(
    message
  );
}

function isThinkingConfigError(message: string): boolean {
  return /thinking[_ ]?(config|level|budget)/i.test(message);
}

function extractSuggestedModel(
  message: string,
  failedModel: string
): string | null {
  const matches = Array.from(
    message.matchAll(/models\/([a-z0-9][a-z0-9._-]+)/gi)
  );
  for (const match of matches) {
    const candidate = match[1]?.trim();
    if (
      candidate &&
      candidate.toLowerCase() !== failedModel.toLowerCase()
    ) {
      return candidate;
    }
  }
  return null;
}

function buildOrderedCandidates(primaryModel: string): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();

  for (const model of [primaryModel, ...FALLBACK_GEMINI_MODELS]) {
    if (!model || seen.has(model)) continue;
    seen.add(model);
    unique.push(model);
  }

  const now = Date.now();
  const healthy: string[] = [];
  const cooled: Array<{ model: string; until: number }> = [];

  for (const model of unique) {
    const until = modelCooldownUntil.get(model) ?? 0;
    if (until > now) {
      cooled.push({ model, until });
    } else {
      if (until > 0) modelCooldownUntil.delete(model);
      healthy.push(model);
    }
  }

  cooled.sort((a, b) => a.until - b.until);
  return [...healthy, ...cooled.map((item) => item.model)];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function formatGeminiError(err: unknown, triedModels: string[]): Error {
  const { message, statusCode } = extractErrorDetails(err);

  if (isAuthError(message, statusCode)) {
    return new Error(
      `API key Google AI Studio không hợp lệ hoặc chưa được cấp quyền (${message}).`
    );
  }

  if (isQuotaOrRateError(message, statusCode)) {
    return new Error(
      `Google AI Studio API tạm thời vượt hạn mức/tần suất (đã thử chuyển qua các model dự phòng: ${triedModels.join(", ")}). Vui lòng thử lại sau ít phút. Chi tiết: ${message}`
    );
  }

  if (isHighDemandOrTransientError(message, statusCode)) {
    return new Error(
      `Hệ thống Google Gemini API đang quá tải tạm thời ở tất cả các model dự phòng (${triedModels.join(", ")}). Vui lòng bấm thử lại sau 15–30 giây. Chi tiết: ${message}`
    );
  }

  if (isModelUnavailableError(message, statusCode)) {
    return new Error(
      `Model Gemini không khả dụng (đã thử: ${triedModels.join(", ")}). Hãy đặt biến môi trường GEMINI_MODEL=${DEFAULT_GEMINI_MODEL} trong Vercel. Chi tiết: ${message}`
    );
  }

  return new Error(message);
}

/**
 * Gọi Gemini structured output với mức thinking cấu hình (mặc định gemini-4-hydrogen,
 * thinkingLevel: "high"), vô hiệu hóa retry mù trên cùng một model quá tải để chuyển nhanh
 * sang chuỗi model dự phòng (gemini-4-carbon, gemini-4-argon, gemini-3.8-flash,
 * gemini-3.5-flash, gemini-3.5-flash-lite) khi gặp 503 high demand / 429 / 5xx / lỗi parse.
 */
export async function runGeminiStructuredOutput<T extends z.ZodType>({
  instructions,
  messages,
  schema,
}: {
  instructions: string;
  messages: UserModelMessage[];
  schema: T;
}): Promise<{ output: z.infer<T>; modelUsed: string }> {
  const apiKey = getGeminiApiKey();
  const hasOpenRouter = Boolean(getOpenRouterApiKey());

  if (!apiKey) {
    if (hasOpenRouter) {
      return runOpenRouterStructuredOutput({ instructions, messages, schema });
    }
    throw new Error(
      "Thiếu biến môi trường GOOGLE_GENERATIVE_AI_API_KEY (hoặc OPENROUTER) trong Vercel hoặc .env.local."
    );
  }

  const fallbackOrThrow = async (
    geminiErr: Error
  ): Promise<{ output: z.infer<T>; modelUsed: string }> => {
    if (!getOpenRouterApiKey()) {
      throw geminiErr;
    }
    try {
      return await runOpenRouterStructuredOutput({
        instructions,
        messages,
        schema,
      });
    } catch (openRouterErr) {
      const orMsg =
        openRouterErr instanceof Error
          ? openRouterErr.message
          : String(openRouterErr);
      throw new Error(
        `${geminiErr.message} | Đã tự động chuyển sang OpenRouter (bản miễn phí) nhưng cũng chưa xử lý được: ${orMsg}`
      );
    }
  };

  const google = createGoogleGenerativeAI({ apiKey });
  const thinkingLevel = getGeminiThinkingLevel();
  const isMultimodal = hasBinaryAttachments(messages);
  const attemptTimeoutMs = isMultimodal
    ? MULTIMODAL_ATTEMPT_TIMEOUT_MS
    : TEXT_ATTEMPT_TIMEOUT_MS;
  const startedAt = Date.now();
  const queue = buildOrderedCandidates(normalizeGeminiModelId(getGeminiModel()));
  const tried = new Set<string>();
  let lastError: unknown = null;
  let hadTransientError = false;
  let fatalGeminiError: Error | null = null;

  const effectiveInstructions = `${instructions}\n\n${VIETNAMESE_DIACRITICS_RULE}`;

  const invokeModel = async (
    modelId: string,
    overrideThinkingLevel: GeminiThinkingLevel | null,
    retryDiacriticsPrompt?: string
  ): Promise<z.infer<T>> => {
    const requestMessages: UserModelMessage[] = retryDiacriticsPrompt
      ? [
          ...messages,
          {
            role: "user",
            content: [{ type: "text", text: retryDiacriticsPrompt }],
          },
        ]
      : messages;

    const { output } = await generateText({
      model: google(modelId),
      instructions: effectiveInstructions,
      messages: requestMessages,
      output: Output.object({ schema }),
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(attemptTimeoutMs),
      ...(overrideThinkingLevel
        ? {
            providerOptions: {
              google: {
                thinkingConfig: { thinkingLevel: overrideThinkingLevel },
              } satisfies GoogleLanguageModelOptions,
            },
          }
        : {}),
    });

    const parsed = schema.parse(output);
    const unaccentedFields = detectUnaccentedVietnameseFields(parsed);
    if (unaccentedFields.length > 0) {
      const sampleFields = unaccentedFields.slice(0, 6).join(", ");
      if (!retryDiacriticsPrompt) {
        return invokeModel(
          modelId,
          overrideThinkingLevel,
          `Các trường tiếng Việt sau đang bị viết KHÔNG DẤU: ${sampleFields}. Hãy xuất lại đúng schema JSON với toàn bộ phần tiếng Việt CÓ DẤU đầy đủ chuẩn Unicode UTF-8 (giữ nguyên phần tiếng Anh).`
        );
      }
      throw new Error(
        `Model ${modelId} vẫn trả tiếng Việt không dấu ở trường: ${sampleFields}.`
      );
    }

    return parsed;
  };

  const attemptModelWithThinkingFallback = async (
    modelId: string,
    preferredLevel: GeminiThinkingLevel
  ): Promise<z.infer<T>> => {
    try {
      return await invokeModel(modelId, preferredLevel);
    } catch (err) {
      const details = extractErrorDetails(err);
      if (isThinkingConfigError(details.message)) {
        return await invokeModel(modelId, null);
      }
      throw err;
    }
  };

  while (queue.length > 0) {
    if (
      hasOpenRouter &&
      tried.size >= 2 &&
      Date.now() - startedAt > GEMINI_FAILOVER_BUDGET_MS
    ) {
      break;
    }

    const modelId = queue.shift();
    if (!modelId || tried.has(modelId)) continue;
    tried.add(modelId);

    const effectiveThinkingLevel: GeminiThinkingLevel =
      isMultimodal || tried.size > 1 ? "low" : thinkingLevel;

    try {
      const parsedOutput = await attemptModelWithThinkingFallback(
        modelId,
        effectiveThinkingLevel
      );
      modelCooldownUntil.delete(modelId);
      return { output: parsedOutput, modelUsed: modelId };
    } catch (err) {
      lastError = err;
      const details = extractErrorDetails(err);

      if (isAuthError(details.message, details.statusCode)) {
        fatalGeminiError = formatGeminiError(err, Array.from(tried));
        break;
      }

      const isTransient = isHighDemandOrTransientError(
        details.message,
        details.statusCode
      );
      const isUnavailable = isModelUnavailableError(
        details.message,
        details.statusCode
      );

      if (isTransient) {
        hadTransientError = true;
        modelCooldownUntil.set(modelId, Date.now() + COOLDOWN_MS);
      }

      if (!isTransient && !isUnavailable && !details.isNoObjectError) {
        fatalGeminiError = formatGeminiError(err, Array.from(tried));
        break;
      }

      if (isUnavailable) {
        const suggested = extractSuggestedModel(details.message, modelId);
        if (suggested && !tried.has(suggested) && !queue.includes(suggested)) {
          queue.unshift(suggested);
        }
      }
    }
  }

  if (fatalGeminiError) {
    return fallbackOrThrow(fatalGeminiError);
  }

  // Wave-2 recovery: nếu toàn bộ chuỗi model vừa gặp spike quá tải/503 tạm thời
  // và chưa cấu hình OpenRouter dự phòng, nghỉ ngắn rồi thử lại các model nhẹ.
  if (
    !hasOpenRouter &&
    hadTransientError &&
    Date.now() - startedAt < WAVE2_BUDGET_MS
  ) {
    const jitterMs = Math.floor(Math.random() * 400);
    await sleep(1500 + jitterMs);

    for (const recoveryModel of WAVE2_RECOVERY_MODELS) {
      try {
        const parsedOutput = await attemptModelWithThinkingFallback(
          recoveryModel,
          "low"
        );
        modelCooldownUntil.delete(recoveryModel);
        return { output: parsedOutput, modelUsed: recoveryModel };
      } catch (recoveryErr) {
        lastError = recoveryErr;
        const details = extractErrorDetails(recoveryErr);
        if (isAuthError(details.message, details.statusCode)) {
          return fallbackOrThrow(
            formatGeminiError(recoveryErr, Array.from(tried))
          );
        }
      }
    }
  }

  return fallbackOrThrow(formatGeminiError(lastError, Array.from(tried)));
}
