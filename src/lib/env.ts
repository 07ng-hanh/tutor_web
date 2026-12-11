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

export function getEnvConfigStatus(): {
  hasSupabaseUrl: boolean;
  hasPublishableKey: boolean;
  hasOwnerEmail: boolean;
} {
  return {
    hasSupabaseUrl: Boolean(getSupabaseUrl()),
    hasPublishableKey: Boolean(getSupabasePublishableKey()),
    hasOwnerEmail: Boolean(getOwnerEmail()),
  };
}
