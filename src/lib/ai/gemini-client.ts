import {
  createGoogleGenerativeAI,
  type GoogleLanguageModelOptions,
} from "@ai-sdk/google";
import { generateText, Output, type UserModelMessage } from "ai";
import type { z } from "zod";
import {
  DEFAULT_GEMINI_MODEL,
  getGeminiApiKey,
  getGeminiModel,
  getGeminiThinkingLevel,
  normalizeGeminiModelId,
} from "@/lib/env";

const FALLBACK_GEMINI_MODELS = [
  "gemini-4-hydrogen",
  "gemini-4-carbon",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
] as const;

function isModelUnavailableError(message: string): boolean {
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
  const matches = Array.from(message.matchAll(/models\/([a-z0-9][a-z0-9._-]+)/gi));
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

function formatGeminiError(err: unknown, triedModels: string[]): Error {
  const rawMessage = err instanceof Error ? err.message : String(err);

  if (/api[_ ]?key|unauthenticated|permission denied|401|403/i.test(rawMessage)) {
    return new Error(
      `API key Google AI Studio không hợp lệ hoặc chưa được cấp quyền (${rawMessage}).`
    );
  }

  if (/quota|resource_exhausted|rate limit|429/i.test(rawMessage)) {
    return new Error(
      `Google AI Studio API đã vượt hạn mức/tần suất (lưu ý gói Gemini AI Pro trên web tách riêng với hạn mức API của AI Studio). Chi tiết: ${rawMessage}`
    );
  }

  if (isModelUnavailableError(rawMessage)) {
    return new Error(
      `Model Gemini không khả dụng (đã thử: ${triedModels.join(", ")}). Hãy đặt biến môi trường GEMINI_MODEL=${DEFAULT_GEMINI_MODEL} trong Vercel. Chi tiết: ${rawMessage}`
    );
  }

  return new Error(rawMessage);
}

/**
 * Gọi Gemini structured output với mức thinking cao (mặc định gemini-4-hydrogen,
 * thinkingLevel: "high") và tự động fallback sang gemini-4-carbon / các model mới
 * nếu model cấu hình không khả dụng.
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
  if (!apiKey) {
    throw new Error(
      "Thiếu biến môi trường GOOGLE_GENERATIVE_AI_API_KEY trong Vercel hoặc .env.local."
    );
  }

  const google = createGoogleGenerativeAI({ apiKey });
  const thinkingLevel = getGeminiThinkingLevel();
  const queue: string[] = [normalizeGeminiModelId(getGeminiModel())];
  const tried = new Set<string>();
  let lastError: unknown = null;

  const enqueueFallbacks = (errorMessage: string, failedModel: string) => {
    const suggested = extractSuggestedModel(errorMessage, failedModel);
    if (suggested && !tried.has(suggested) && !queue.includes(suggested)) {
      queue.unshift(suggested);
    }

    for (const fallback of FALLBACK_GEMINI_MODELS) {
      if (!tried.has(fallback) && !queue.includes(fallback)) {
        queue.push(fallback);
      }
    }
  };

  while (queue.length > 0) {
    const modelId = queue.shift();
    if (!modelId || tried.has(modelId)) continue;
    tried.add(modelId);

    const callModel = (withThinkingConfig: boolean) =>
      generateText({
        model: google(modelId),
        instructions,
        messages,
        output: Output.object({ schema }),
        ...(withThinkingConfig
          ? {
              providerOptions: {
                google: {
                  thinkingConfig: { thinkingLevel },
                } satisfies GoogleLanguageModelOptions,
              },
            }
          : {}),
      });

    try {
      const { output } = await callModel(true);
      return { output: schema.parse(output), modelUsed: modelId };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);

      if (isThinkingConfigError(msg)) {
        try {
          const { output } = await callModel(false);
          return { output: schema.parse(output), modelUsed: modelId };
        } catch (retryErr) {
          lastError = retryErr;
          const retryMsg =
            retryErr instanceof Error ? retryErr.message : String(retryErr);
          if (!isModelUnavailableError(retryMsg)) {
            throw formatGeminiError(retryErr, Array.from(tried));
          }
          enqueueFallbacks(retryMsg, modelId);
          continue;
        }
      }

      lastError = err;
      if (!isModelUnavailableError(msg)) {
        throw formatGeminiError(err, Array.from(tried));
      }

      enqueueFallbacks(msg, modelId);
    }
  }

  throw formatGeminiError(lastError, Array.from(tried));
}
