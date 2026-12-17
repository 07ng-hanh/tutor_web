import { inflateSync } from "node:zlib";
import type { UserModelMessage } from "ai";
import { z } from "zod";
import { getDeepSeekApiKey, getDeepSeekModel } from "@/lib/env";

const DEEPSEEK_API_URL = "https://api.deepseek.com/chat/completions";
const DEEPSEEK_FALLBACK_MODELS = ["deepseek-chat", "deepseek-reasoner"] as const;
const DEEPSEEK_TIMEOUT_MS = 45_000;
const MAX_PDF_TEXT_CHARS = 28_000;

interface DeepSeekChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

const deepSeekResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z
          .object({
            content: z.string().nullable().optional(),
          })
          .optional(),
      })
    )
    .optional(),
  error: z
    .object({
      message: z.string().optional(),
    })
    .optional(),
});

function toUint8Array(data: unknown): Uint8Array | null {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (typeof data === "string") {
    const trimmed = data.trim();
    if (!trimmed || /^https?:\/\//i.test(trimmed)) return null;
    const base64Payload = trimmed.includes(",")
      ? (trimmed.split(",")[1] ?? "")
      : trimmed;
    try {
      return new Uint8Array(Buffer.from(base64Payload, "base64"));
    } catch {
      return null;
    }
  }
  return null;
}

function unescapePdfLiteral(raw: string): string {
  return raw
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, " ")
    .replace(/\\t/g, " ")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\");
}

function extractTextOperatorsFromStream(streamText: string): string[] {
  const chunks: string[] = [];
  const tjMatches = streamText.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g);
  for (const m of tjMatches) {
    const decoded = unescapePdfLiteral(m[1] ?? "").trim();
    if (decoded) chunks.push(decoded);
  }

  const tjArrayMatches = streamText.matchAll(/\[([\s\S]*?)\]\s*TJ/g);
  for (const arrMatch of tjArrayMatches) {
    const inner = arrMatch[1] ?? "";
    const parts: string[] = [];
    const literalMatches = inner.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g);
    for (const lit of literalMatches) {
      parts.push(unescapePdfLiteral(lit[1] ?? ""));
    }
    const joined = parts.join("").trim();
    if (joined) chunks.push(joined);
  }

  return chunks;
}

/** Trích xuất văn bản nhúng (nếu PDF có text layer) bằng zlib thuần, không dùng thư viện ngoài. */
export function extractEmbeddedPdfText(bytes: Uint8Array): string {
  const latin1 = Buffer.from(bytes).toString("latin1");
  const collected: string[] = [];
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;

  for (const match of latin1.matchAll(streamRegex)) {
    const rawStream = match[1];
    if (!rawStream || rawStream.length > 2_000_000) continue;

    let decoded = rawStream;
    try {
      const inflated = inflateSync(Buffer.from(rawStream, "latin1"));
      decoded = inflated.toString("latin1");
    } catch {
      // Stream may already be uncompressed
    }

    if (!decoded.includes("Tj") && !decoded.includes("TJ")) continue;
    const ops = extractTextOperatorsFromStream(decoded);
    if (ops.length > 0) {
      collected.push(ops.join(" "));
    }
  }

  const merged = collected
    .join("\n")
    .replace(/[^\x20-\x7E\n\u00C0-\u1EF9]/g, " ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return merged.slice(0, MAX_PDF_TEXT_CHARS);
}

function prepareDeepSeekUserPrompt(messages: UserModelMessage[]): {
  promptText: string;
} {
  const textSegments: string[] = [];
  let hasBinaryMedia = false;
  let hasExtractedMediaText = false;

  for (const msg of messages) {
    if (typeof msg.content === "string") {
      if (msg.content.trim()) textSegments.push(msg.content.trim());
      continue;
    }

    if (!Array.isArray(msg.content)) continue;

    for (const part of msg.content) {
      if (part.type === "text") {
        if (part.text.trim()) textSegments.push(part.text.trim());
        continue;
      }

      if (part.type === "image") {
        hasBinaryMedia = true;
        continue;
      }

      if (part.type === "file") {
        const mime = (part.mediaType ?? "").toLowerCase();
        const bytes = toUint8Array(part.data);

        if (mime.startsWith("text/") && bytes) {
          const decoded = new TextDecoder().decode(bytes).trim();
          if (decoded.length > 0) {
            hasExtractedMediaText = true;
            textSegments.push(
              `[NỘI DUNG TỆP VĂN BẢN ĐÍNH KÈM]:\n${decoded.slice(0, MAX_PDF_TEXT_CHARS)}`
            );
          }
          continue;
        }

        if (mime === "application/pdf" && bytes) {
          hasBinaryMedia = true;
          const pdfText = extractEmbeddedPdfText(bytes);
          if (pdfText.replace(/\s+/g, "").length >= 25) {
            hasExtractedMediaText = true;
            textSegments.push(
              `[NỘI DUNG VĂN BẢN TRÍCH TỪ TỆP PDF]:\n${pdfText}`
            );
          }
          continue;
        }

        hasBinaryMedia = true;
      }
    }
  }

  if (hasBinaryMedia && !hasExtractedMediaText) {
    throw new Error(
      "Gemini OCR đang tạm quá tải hoặc chưa khả dụng, còn DeepSeek API chỉ xử lý văn bản nên chưa đọc trực tiếp được ảnh chụp / PDF dạng ảnh scan. Vui lòng thử lại sau 15–30 giây hoặc dán/sửa văn bản OCR."
    );
  }

  return { promptText: textSegments.join("\n\n").trim() };
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced?.[1]) return fenced[1].trim();

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function buildDeepSeekModelQueue(): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const model of [getDeepSeekModel(), ...DEEPSEEK_FALLBACK_MODELS]) {
    if (!model || seen.has(model)) continue;
    seen.add(model);
    unique.push(model);
  }
  return unique;
}

function formatDeepSeekHttpError(status: number, bodyText: string): Error {
  const parsed = (() => {
    try {
      const res = deepSeekResponseSchema.safeParse(JSON.parse(bodyText));
      return res.success ? res.data.error?.message : undefined;
    } catch {
      return undefined;
    }
  })();

  const detail = parsed || bodyText.slice(0, 300) || `HTTP ${status}`;

  if (status === 401 || status === 403) {
    return new Error(
      `API key DeepSeek không hợp lệ hoặc bị từ chối quyền (${detail}).`
    );
  }

  if (status === 402) {
    return new Error(
      `Tài khoản DeepSeek API đã hết số dư (HTTP 402). Vui lòng nạp thêm credit trong platform.deepseek.com (${detail}).`
    );
  }

  if (status === 429) {
    return new Error(`DeepSeek API đang vượt giới hạn tần suất (${detail}).`);
  }

  return new Error(`DeepSeek API lỗi HTTP ${status}: ${detail}`);
}

async function callDeepSeekCompletion({
  apiKey,
  modelId,
  messages,
  useJsonObjectFormat,
}: {
  apiKey: string;
  modelId: string;
  messages: DeepSeekChatMessage[];
  useJsonObjectFormat: boolean;
}): Promise<string> {
  const isReasoner = modelId === "deepseek-reasoner";
  const body: Record<string, unknown> = {
    model: modelId,
    messages,
    max_tokens: 8192,
  };

  if (!isReasoner) {
    body.temperature = 0.2;
    if (useJsonObjectFormat) {
      body.response_format = { type: "json_object" };
    }
  }

  const res = await fetch(DEEPSEEK_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(DEEPSEEK_TIMEOUT_MS),
  });

  const rawText = await res.text();
  if (!res.ok) {
    if (res.status === 400 && useJsonObjectFormat && /response_format/i.test(rawText)) {
      return callDeepSeekCompletion({
        apiKey,
        modelId,
        messages,
        useJsonObjectFormat: false,
      });
    }
    throw formatDeepSeekHttpError(res.status, rawText);
  }

  const envelope = deepSeekResponseSchema.safeParse(JSON.parse(rawText));
  const content = envelope.success
    ? envelope.data.choices?.[0]?.message?.content
    : null;

  if (!content || content.trim().length === 0) {
    throw new Error(`DeepSeek (${modelId}) trả về phản hồi rỗng.`);
  }

  return content;
}

/**
 * Gọi DeepSeek Chat Completions API với structured JSON output kiểm tra bằng Zod.
 * Không cần cài thêm gói npm ngoài; dùng làm fallback tự động khi Gemini gặp lỗi hoặc quá tải.
 */
export async function runDeepSeekStructuredOutput<T extends z.ZodType>({
  instructions,
  messages,
  schema,
}: {
  instructions: string;
  messages: UserModelMessage[];
  schema: T;
}): Promise<{ output: z.infer<T>; modelUsed: string }> {
  const apiKey = getDeepSeekApiKey();
  if (!apiKey) {
    throw new Error(
      "Thiếu biến môi trường DEEPSEEK_API_KEY trong Vercel hoặc .env.local."
    );
  }

  const { promptText } = prepareDeepSeekUserPrompt(messages);
  const schemaJson = JSON.stringify(z.toJSONSchema(schema));

  const systemPrompt = [
    instructions,
    "",
    "=== ĐỊNH DẠNG ĐẦU RA BẮT BUỘC (JSON) ===",
    "Chỉ trả về DUY NHẤT 1 JSON object hợp lệ (không markdown, không lời giải thích ngoài JSON) tuân thủ tuyệt đối JSON Schema sau:",
    schemaJson,
  ].join("\n");

  const queue = buildDeepSeekModelQueue();
  let lastError: unknown = null;

  for (const modelId of queue) {
    const conversation: DeepSeekChatMessage[] = [
      { role: "system", content: systemPrompt },
      { role: "user", content: promptText || "Hãy thực hiện yêu cầu theo JSON Schema." },
    ];

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const rawContent = await callDeepSeekCompletion({
          apiKey,
          modelId,
          messages: conversation,
          useJsonObjectFormat: true,
        });

        const cleanedJson = stripJsonCodeFences(rawContent);
        const parsedRaw: unknown = JSON.parse(cleanedJson);
        const validated = schema.parse(parsedRaw);
        return { output: validated, modelUsed: `deepseek:${modelId}` };
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);

        // Không retry cùng model nếu lỗi xác thực, hết số dư, hoặc thiếu chữ OCR
        if (/401|403|402|hết số dư|không hợp lệ|chỉ xử lý văn bản/i.test(msg)) {
          throw err;
        }

        // Nếu chỉ lỗi format JSON/Zod ở lần đầu tiên, yêu cầu DeepSeek sửa lại đúng schema
        if (
          attempt === 0 &&
          (err instanceof SyntaxError || err instanceof z.ZodError)
        ) {
          conversation.push({
            role: "user",
            content: `JSON vừa trả về chưa đúng schema (${msg}). Hãy xuất lại DUY NHẤT 1 JSON object hợp lệ khớp hoàn toàn với JSON Schema đã cung cấp.`,
          });
          continue;
        }

        break;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Không gọi được DeepSeek API.");
}
