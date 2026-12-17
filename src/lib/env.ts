export function getSupabaseUrl(): string | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  return url && url.length > 0 ? url : null;
}

export function getSupabasePublishableKey(): string | null {
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function getOwnerEmail(): string | null {
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  return email && email.length > 0 ? email : null;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabasePublishableKey());
}

export function isAuthConfigured(): boolean {
  return Boolean(isSupabaseConfigured() && getOwnerEmail());
}

export const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";

export type GeminiThinkingLevel =
  | "minimal"
  | "low"
  | "medium"
  | "high"
  | "xhigh";

export const DEFAULT_GEMINI_THINKING_LEVEL: GeminiThinkingLevel = "high";

export function normalizeGeminiModelId(raw: string): string {
  return raw.trim().replace(/^models\//i, "");
}

export function getGeminiApiKey(): string | null {
  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function getGeminiModel(): string {
  const raw = process.env.GEMINI_MODEL?.trim();
  if (!raw) return DEFAULT_GEMINI_MODEL;
  const normalized = normalizeGeminiModelId(raw);
  return normalized.length > 0 ? normalized : DEFAULT_GEMINI_MODEL;
}

export function getGeminiThinkingLevel(): GeminiThinkingLevel {
  const raw = process.env.GEMINI_THINKING_LEVEL?.trim().toLowerCase();
  if (
    raw === "minimal" ||
    raw === "low" ||
    raw === "medium" ||
    raw === "high" ||
    raw === "xhigh"
  ) {
    return raw;
  }
  return DEFAULT_GEMINI_THINKING_LEVEL;
}

export const DEFAULT_DEEPSEEK_MODEL = "deepseek-chat";

export function getDeepSeekApiKey(): string | null {
  const key = process.env.DEEPSEEK_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function getDeepSeekModel(): string {
  const raw = process.env.DEEPSEEK_MODEL?.trim();
  return raw && raw.length > 0 ? raw : DEFAULT_DEEPSEEK_MODEL;
}

export function isDeepSeekConfigured(): boolean {
  return Boolean(getDeepSeekApiKey());
}

export function isAiConfigured(): boolean {
  return Boolean(getGeminiApiKey() || getDeepSeekApiKey());
}

export function isGeminiConfigured(): boolean {
  return isAiConfigured();
}

export function getEnvConfigStatus(): {
  hasSupabaseUrl: boolean;
  hasPublishableKey: boolean;
  hasOwnerEmail: boolean;
  hasGeminiApiKey: boolean;
  hasGeminiModel: boolean;
  hasDeepSeekApiKey: boolean;
} {
  return {
    hasSupabaseUrl: Boolean(getSupabaseUrl()),
    hasPublishableKey: Boolean(getSupabasePublishableKey()),
    hasOwnerEmail: Boolean(getOwnerEmail()),
    hasGeminiApiKey: Boolean(getGeminiApiKey()),
    hasGeminiModel: Boolean(process.env.GEMINI_MODEL?.trim()),
    hasDeepSeekApiKey: Boolean(getDeepSeekApiKey()),
  };
}
