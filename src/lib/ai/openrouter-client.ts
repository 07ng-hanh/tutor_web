import { inflateSync } from "node:zlib";
import type { UserModelMessage } from "ai";
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
} from "pdf-lib";
import { z } from "zod";
import {
  detectUnaccentedVietnameseFields,
  VIETNAMESE_DIACRITICS_RULE,
} from "@/lib/ai/vietnamese-guard";
import {
  DEFAULT_OPENROUTER_MODEL,
  getOpenRouterApiKey,
  getOpenRouterModel,
  isFreeOpenRouterModel,
} from "@/lib/env";

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_TEXT_TIMEOUT_MS = 50_000;
const OPENROUTER_VISION_TIMEOUT_MS = 65_000;
const COOLDOWN_MS = 60_000;
const MAX_PDF_TEXT_CHARS = 28_000;
const MAX_PDF_SCAN_IMAGES = 12;
const MAX_PDF_SCAN_TOTAL_BYTES = 12_000_000;

/** Danh sách model miễn phí ($0) hỗ trợ Vision/OCR trên OpenRouter. */
export const OPENROUTER_VISION_FREE_MODELS = [
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "google/gemma-4-26b-a4b-it:free",
  "openrouter/free",
] as const;

/** Danh sách model miễn phí ($0) xử lý văn bản & structured JSON trên OpenRouter. */
export const OPENROUTER_TEXT_FREE_MODELS = [
  "z-ai/glm-5.3:free",
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "google/gemma-4-26b-a4b-it:free",
  "openrouter/free",
] as const;

const openRouterCooldownUntil = new Map<string, number>();

type OpenRouterContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }
  | { type: "file"; file: { filename: string; file_data: string } };

interface OpenRouterChatMessage {
  role: "system" | "user" | "assistant";
  content: string | OpenRouterContentPart[];
}

interface ExtractedPdfJpeg {
  pageNumber: number;
  bytes: Uint8Array;
}

interface PreparedOpenRouterPayload {
  userParts: OpenRouterContentPart[];
  textOnlyFallbackParts: OpenRouterContentPart[];
  hasImages: boolean;
  hasPdfFilePart: boolean;
  hasUnreadableMedia: boolean;
}

const openRouterContentPartSchema = z.object({
  type: z.string().optional(),
  text: z.string().optional(),
});

const openRouterResponseSchema = z.object({
  model: z.string().optional(),
  choices: z
    .array(
      z.object({
        message: z
          .object({
            content: z
              .union([z.string(), z.array(openRouterContentPartSchema)])
              .nullable()
              .optional(),
          })
          .optional(),
      })
    )
    .optional(),
  error: z
    .object({
      message: z.string().optional(),
      code: z.union([z.string(), z.number()]).optional(),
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
  if (typeof data === "object" && data !== null && "data" in data) {
    return toUint8Array((data as { data: unknown }).data);
  }
  return null;
}

function toImageDataUrl(raw: unknown, mediaType?: string): string | null {
  if (raw instanceof URL) return raw.toString();
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/^(https?:\/\/|data:image\/)/i.test(trimmed)) {
      return trimmed;
    }
    const safeMime =
      mediaType && mediaType.startsWith("image/") ? mediaType : "image/jpeg";
    return `data:${safeMime};base64,${trimmed}`;
  }
  const bytes = toUint8Array(raw);
  if (!bytes) return null;
  const safeMime =
    mediaType && mediaType.startsWith("image/") ? mediaType : "image/jpeg";
  return `data:${safeMime};base64,${Buffer.from(bytes).toString("base64")}`;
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
      // Stream có thể chưa nén hoặc là dữ liệu ảnh nhị phân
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

function hasDctDecodeFilter(dict: PDFDict): boolean {
  const filterObj = dict.lookup(PDFName.of("Filter"));
  if (filterObj instanceof PDFName) {
    return filterObj.decodeText() === "DCTDecode";
  }
  if (filterObj instanceof PDFArray) {
    for (let i = 0; i < filterObj.size(); i += 1) {
      const item = filterObj.lookup(i);
      if (item instanceof PDFName && item.decodeText() === "DCTDecode") {
        return true;
      }
    }
  }
  return false;
}

/**
 * Tách các ảnh scan JPEG (/DCTDecode) bên trong tệp PDF để gửi sang OpenRouter Vision free
 * mà không phải trả phí mistral-ocr.
 */
export async function extractEmbeddedPdfJpegs(
  bytes: Uint8Array
): Promise<ExtractedPdfJpeg[]> {
  try {
    const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const pages = pdfDoc.getPages();
    const results: ExtractedPdfJpeg[] = [];
    let totalBytes = 0;

    for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
      if (results.length >= MAX_PDF_SCAN_IMAGES) break;
      const page = pages[pageIndex];
      if (!page) continue;

      const resources = page.node.Resources();
      const xObjects = resources?.lookupMaybe(PDFName.of("XObject"), PDFDict);
      if (!xObjects) continue;

      for (const [, rawObj] of xObjects.entries()) {
        if (results.length >= MAX_PDF_SCAN_IMAGES) break;
        const resolved =
          rawObj instanceof PDFRef ? pdfDoc.context.lookup(rawObj) : rawObj;
        if (!(resolved instanceof PDFRawStream)) continue;

        const subtype = resolved.dict.lookupMaybe(PDFName.of("Subtype"), PDFName);
        if (!subtype || subtype.decodeText() !== "Image") continue;
        if (!hasDctDecodeFilter(resolved.dict)) continue;

        const width =
          resolved.dict.lookupMaybe(PDFName.of("Width"), PDFNumber)?.asNumber() ??
          0;
        const height =
          resolved.dict.lookupMaybe(PDFName.of("Height"), PDFNumber)?.asNumber() ??
          0;
        if ((width > 0 && width < 200) || (height > 0 && height < 200)) {
          continue;
        }

        const jpegBytes = resolved.getContents();
        if (jpegBytes.length < 2 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
          continue;
        }
        if (totalBytes + jpegBytes.length > MAX_PDF_SCAN_TOTAL_BYTES) {
          break;
        }

        totalBytes += jpegBytes.length;
        results.push({
          pageNumber: pageIndex + 1,
          bytes: jpegBytes,
        });
      }
    }

    return results;
  } catch {
    return [];
  }
}

async function prepareOpenRouterPayload(
  messages: UserModelMessage[]
): Promise<PreparedOpenRouterPayload> {
  const userParts: OpenRouterContentPart[] = [];
  const textOnlyFallbackParts: OpenRouterContentPart[] = [];
  let hasImages = false;
  let hasPdfFilePart = false;
  let hasUnreadableMedia = false;

  for (const msg of messages) {
    if (typeof msg.content === "string") {
      const trimmed = msg.content.trim();
      if (trimmed) {
        const textPart: OpenRouterContentPart = { type: "text", text: trimmed };
        userParts.push(textPart);
        textOnlyFallbackParts.push(textPart);
      }
      continue;
    }

    if (!Array.isArray(msg.content)) continue;

    for (const part of msg.content) {
      if (part.type === "text") {
        const trimmed = part.text.trim();
        if (trimmed) {
          const textPart: OpenRouterContentPart = { type: "text", text: trimmed };
          userParts.push(textPart);
          textOnlyFallbackParts.push(textPart);
        }
        continue;
      }

      if (part.type === "image") {
        const url = toImageDataUrl(part.image, part.mediaType);
        if (url) {
          hasImages = true;
          userParts.push({ type: "image_url", image_url: { url } });
        } else {
          hasUnreadableMedia = true;
        }
        continue;
      }

      if (part.type === "file") {
        const mime = (part.mediaType ?? "").toLowerCase();
        if (mime.startsWith("audio/")) {
          // Audio đề thi không bao giờ gửi sang AI theo AGENTS.md
          continue;
        }

        if (mime.startsWith("image/")) {
          const url = toImageDataUrl(part.data, mime);
          if (url) {
            hasImages = true;
            userParts.push({ type: "image_url", image_url: { url } });
          } else {
            hasUnreadableMedia = true;
          }
          continue;
        }

        const bytes = toUint8Array(part.data);
        if (mime.startsWith("text/") && bytes) {
          const decoded = new TextDecoder().decode(bytes).trim();
          if (decoded.length > 0) {
            const textPart: OpenRouterContentPart = {
              type: "text",
              text: `[NỘI DUNG TỆP VĂN BẢN ĐÍNH KÈM]:\n${decoded.slice(0, MAX_PDF_TEXT_CHARS)}`,
            };
            userParts.push(textPart);
            textOnlyFallbackParts.push(textPart);
          }
          continue;
        }

        if (mime === "application/pdf" && bytes) {
          const pdfText = extractEmbeddedPdfText(bytes);
          const textNonSpaceLen = pdfText.replace(/\s+/g, "").length;
          const hasAnyTextLayer = textNonSpaceLen >= 25;
          const hasRichTextLayer = textNonSpaceLen >= 200;

          if (hasAnyTextLayer) {
            textOnlyFallbackParts.push({
              type: "text",
              text: `[NỘI DUNG VĂN BẢN TRÍCH TỪ TỆP PDF]:\n${pdfText}`,
            });
          }

          if (!hasRichTextLayer) {
            const scanJpegs = await extractEmbeddedPdfJpegs(bytes);
            if (scanJpegs.length > 0) {
              hasImages = true;
              for (const scan of scanJpegs) {
                userParts.push({
                  type: "text",
                  text: `[Ảnh scan Trang ${scan.pageNumber} của tệp PDF đính kèm]:`,
                });
                userParts.push({
                  type: "image_url",
                  image_url: {
                    url: `data:image/jpeg;base64,${Buffer.from(scan.bytes).toString("base64")}`,
                  },
                });
              }
              continue;
            }
          }

          // Dùng OpenRouter file-parser với engine pdf-text (miễn phí $0, tuyệt đối không dùng mistral-ocr)
          hasPdfFilePart = true;
          userParts.push({
            type: "file",
            file: {
              filename: part.filename?.trim() || "document.pdf",
              file_data: `data:application/pdf;base64,${Buffer.from(bytes).toString("base64")}`,
            },
          });
          continue;
        }

        hasUnreadableMedia = true;
      }
    }
  }

  return {
    userParts,
    textOnlyFallbackParts,
    hasImages,
    hasPdfFilePart,
    hasUnreadableMedia,
  };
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

/** Xây hàng đợi các model OpenRouter bản miễn phí ($0), ưu tiên model chưa bị cooldown. */
export function buildOpenRouterModelQueue(hasImages: boolean): string[] {
  const baseQueue = hasImages
    ? OPENROUTER_VISION_FREE_MODELS
    : OPENROUTER_TEXT_FREE_MODELS;
  const preferred = getOpenRouterModel();

  const orderedRaw: string[] = [];
  if (
    preferred !== DEFAULT_OPENROUTER_MODEL &&
    isFreeOpenRouterModel(preferred)
  ) {
    orderedRaw.push(preferred);
  }
  orderedRaw.push(...baseQueue);

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const model of orderedRaw) {
    if (!model || !isFreeOpenRouterModel(model) || seen.has(model)) continue;
    seen.add(model);
    unique.push(model);
  }

  const now = Date.now();
  const healthy: string[] = [];
  const cooled: Array<{ model: string; until: number }> = [];

  for (const model of unique) {
    const until = openRouterCooldownUntil.get(model) ?? 0;
    if (until > now) {
      cooled.push({ model, until });
    } else {
      if (until > 0) openRouterCooldownUntil.delete(model);
      healthy.push(model);
    }
  }

  cooled.sort((a, b) => a.until - b.until);
  return [...healthy, ...cooled.map((item) => item.model)];
}

function formatOpenRouterHttpError(status: number, bodyText: string): Error {
  const parsedMessage = (() => {
    try {
      const res = openRouterResponseSchema.safeParse(JSON.parse(bodyText));
      return res.success ? res.data.error?.message : undefined;
    } catch {
      return undefined;
    }
  })();

  const detail = parsedMessage || bodyText.slice(0, 320) || `HTTP ${status}`;

  if (status === 401 || status === 403) {
    return new Error(
      `API key OPENROUTER không hợp lệ hoặc bị từ chối quyền (${detail}).`
    );
  }

  if (status === 402) {
    return new Error(
      `Tài khoản OPENROUTER gặp giới hạn tín dụng cho yêu cầu này (HTTP 402: ${detail}).`
    );
  }

  if (status === 429) {
    return new Error(
      `Các model miễn phí trên OpenRouter đang vượt giới hạn tần suất (${detail}).`
    );
  }

  return new Error(`OpenRouter API lỗi HTTP ${status}: ${detail}`);
}

function extractMessageText(
  content: string | Array<{ type?: string; text?: string }> | null | undefined
): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("")
    .trim();
}

async function callOpenRouterCompletion({
  apiKey,
  modelId,
  messages,
  useJsonObjectFormat,
  usePdfTextPlugin,
  timeoutMs,
  useLowReasoning = true,
}: {
  apiKey: string;
  modelId: string;
  messages: OpenRouterChatMessage[];
  useJsonObjectFormat: boolean;
  usePdfTextPlugin: boolean;
  timeoutMs: number;
  useLowReasoning?: boolean;
}): Promise<{ text: string; resolvedModel: string }> {
  const body: Record<string, unknown> = {
    model: modelId,
    messages,
    temperature: 0.2,
    max_tokens: 8192,
  };

  if (useLowReasoning) {
    body.reasoning = { effort: "low" };
  }

  if (useJsonObjectFormat) {
    body.response_format = { type: "json_object" };
  }

  if (usePdfTextPlugin) {
    body.plugins = [
      {
        id: "file-parser",
        pdf: { engine: "pdf-text" },
      },
    ];
  }

  const res = await fetch(OPENROUTER_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "HTTP-Referer": "https://hanh-tutor.vercel.app",
      "X-Title": "Hanh Tutor 4 Skills B1 Preliminary",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

  const rawText = await res.text();
  if (!res.ok) {
    if (
      res.status === 400 &&
      useLowReasoning &&
      /reasoning|effort/i.test(rawText)
    ) {
      return callOpenRouterCompletion({
        apiKey,
        modelId,
        messages,
        useJsonObjectFormat,
        usePdfTextPlugin,
        timeoutMs,
        useLowReasoning: false,
      });
    }
    if (
      res.status === 400 &&
      useJsonObjectFormat &&
      /response_format|json_object|structured/i.test(rawText)
    ) {
      return callOpenRouterCompletion({
        apiKey,
        modelId,
        messages,
        useJsonObjectFormat: false,
        usePdfTextPlugin,
        timeoutMs,
        useLowReasoning,
      });
    }
    throw formatOpenRouterHttpError(res.status, rawText);
  }

  const envelope = openRouterResponseSchema.safeParse(JSON.parse(rawText));
  if (envelope.success && envelope.data.error?.message) {
    throw new Error(
      `OpenRouter (${modelId}) báo lỗi: ${envelope.data.error.message}`
    );
  }

  const text = envelope.success
    ? extractMessageText(envelope.data.choices?.[0]?.message?.content)
    : "";

  if (!text || text.trim().length === 0) {
    throw new Error(`OpenRouter (${modelId}) trả về phản hồi rỗng.`);
  }

  const actualModel =
    envelope.success && envelope.data.model?.trim()
      ? envelope.data.model.trim()
      : modelId;

  return { text, resolvedModel: actualModel };
}

function buildConversation(
  systemPrompt: string,
  userParts: OpenRouterContentPart[],
  mergeSystemIntoUser: boolean
): OpenRouterChatMessage[] {
  const safeUserParts: OpenRouterContentPart[] =
    userParts.length > 0
      ? userParts
      : [{ type: "text", text: "Hãy thực hiện yêu cầu theo JSON Schema." }];

  if (mergeSystemIntoUser) {
    return [
      {
        role: "user",
        content: [
          { type: "text", text: `${systemPrompt}\n\n=== YÊU CẦU ===` },
          ...safeUserParts,
        ],
      },
    ];
  }

  return [
    { role: "system", content: systemPrompt },
    { role: "user", content: safeUserParts },
  ];
}

/**
 * Gọi OpenRouter API (chỉ dùng các model miễn phí $0 `:free` và `openrouter/free`)
 * với structured JSON output kiểm tra bằng Zod. Hỗ trợ cả fallback văn bản và OCR ảnh/PDF.
 */
export async function runOpenRouterStructuredOutput<T extends z.ZodType>({
  instructions,
  messages,
  schema,
}: {
  instructions: string;
  messages: UserModelMessage[];
  schema: T;
}): Promise<{ output: z.infer<T>; modelUsed: string }> {
  const apiKey = getOpenRouterApiKey();
  if (!apiKey) {
    throw new Error(
      "Thiếu biến môi trường OPENROUTER trong Vercel hoặc .env.local."
    );
  }

  const prepared = await prepareOpenRouterPayload(messages);
  if (prepared.userParts.length === 0 && prepared.hasUnreadableMedia) {
    throw new Error(
      "Tệp đính kèm chưa trích xuất được nội dung cho OpenRouter bản miễn phí. Hãy thử tải ảnh chụp JPEG/PNG hoặc dán nội dung trực tiếp."
    );
  }

  const schemaJson = JSON.stringify(z.toJSONSchema(schema));
  const systemPrompt = [
    instructions,
    "",
    VIETNAMESE_DIACRITICS_RULE,
    "",
    "=== ĐỊNH DẠNG ĐẦU RA BẮT BUỘC (JSON) ===",
    "Chỉ trả về DUY NHẤT 1 JSON object hợp lệ (không markdown, không lời giải thích ngoài JSON) tuân thủ tuyệt đối JSON Schema sau:",
    schemaJson,
  ].join("\n");

  const timeoutMs =
    prepared.hasImages || prepared.hasPdfFilePart
      ? OPENROUTER_VISION_TIMEOUT_MS
      : OPENROUTER_TEXT_TIMEOUT_MS;
  const queue = buildOpenRouterModelQueue(prepared.hasImages);
  let lastError: unknown = null;

  for (const modelId of queue) {
    let activeUserParts = prepared.userParts;
    let activePdfPlugin = prepared.hasPdfFilePart;
    let mergeSystemIntoUser = false;
    let conversation = buildConversation(
      systemPrompt,
      activeUserParts,
      mergeSystemIntoUser
    );

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const { text, resolvedModel } = await callOpenRouterCompletion({
          apiKey,
          modelId,
          messages: conversation,
          useJsonObjectFormat: true,
          usePdfTextPlugin: activePdfPlugin,
          timeoutMs,
        });

        const cleanedJson = stripJsonCodeFences(text);
        const parsedRaw: unknown = JSON.parse(cleanedJson);
        const validated = schema.parse(parsedRaw);
        const unaccentedFields = detectUnaccentedVietnameseFields(validated);
        if (unaccentedFields.length > 0) {
          const sampleFields = unaccentedFields.slice(0, 6).join(", ");
          if (attempt === 0) {
            conversation.push({
              role: "user",
              content: `Các trường tiếng Việt sau đang bị viết KHÔNG DẤU: ${sampleFields}. Hãy xuất lại DUY NHẤT 1 JSON object hợp lệ theo đúng JSON Schema, viết tiếng Việt CÓ DẤU đầy đủ chuẩn Unicode UTF-8 cho toàn bộ các trường tiếng Việt (giữ nguyên tiếng Anh cho từ vựng, trích dẫn và câu ví dụ tiếng Anh).`,
            });
            continue;
          }
          throw new Error(
            `Phản hồi OpenRouter (${modelId}) vẫn chứa tiếng Việt không dấu ở trường: ${sampleFields}.`
          );
        }
        openRouterCooldownUntil.delete(modelId);
        return { output: validated, modelUsed: `openrouter:${resolvedModel}` };
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);

        // Lỗi xác thực / giới hạn tài khoản -> dừng ngay không retry vô ích
        if (/401|403|402|không hợp lệ|tín dụng/i.test(msg)) {
          throw err;
        }

        // Một số endpoint Gemma không chấp nhận system/developer instruction -> gộp vào user prompt
        if (
          attempt === 0 &&
          !mergeSystemIntoUser &&
          /developer instruction|system message|role.*system/i.test(msg)
        ) {
          mergeSystemIntoUser = true;
          conversation = buildConversation(systemPrompt, activeUserParts, true);
          continue;
        }

        // Nếu model không nhận file PDF qua plugin nhưng đã trích sẵn text layer -> thử lại bằng text thuần
        if (
          attempt === 0 &&
          activePdfPlugin &&
          prepared.textOnlyFallbackParts.length > 0 &&
          /file-parser|file_data|pdf|400|multimodal|unsupported/i.test(msg)
        ) {
          activePdfPlugin = false;
          activeUserParts = prepared.textOnlyFallbackParts;
          conversation = buildConversation(
            systemPrompt,
            activeUserParts,
            mergeSystemIntoUser
          );
          continue;
        }

        // Nếu chỉ lỗi format JSON/Zod ở lần đầu tiên, yêu cầu model sửa lại đúng schema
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

        if (
          /429|500|502|503|504|404|timeout|timed out|aborted|rate|overloaded|rỗng/i.test(
            msg
          )
        ) {
          openRouterCooldownUntil.set(modelId, Date.now() + COOLDOWN_MS);
        }

        break;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Không gọi được OpenRouter API (bản miễn phí).");
}
