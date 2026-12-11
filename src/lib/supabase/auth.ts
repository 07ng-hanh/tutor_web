import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getOwnerEmail, isAuthConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export interface AuthenticatedOwner {
  supabase: SupabaseClient;
  userId: string;
  email: string;
}

export function isAllowedOwnerEmail(email: string | null | undefined): boolean {
  const ownerEmail = getOwnerEmail();
  if (!ownerEmail || !email) return false;
  return email.trim().toLowerCase() === ownerEmail;
}

export async function ensureOwnerProfile(
  supabase: SupabaseClient,
  userId: string,
  email: string
): Promise<boolean> {
  const { data: existing, error: selectError } = await supabase
    .from("owner_profile")
    .select("user_id")
    .eq("id", true)
    .maybeSingle();

  if (selectError) {
    return false;
  }

  if (!existing) {
    const { error: insertError } = await supabase
      .from("owner_profile")
      .insert({ id: true, user_id: userId, email });

    if (!insertError) {
      return true;
    }

    // Check if inserted concurrently by same owner
    const { data: retry } = await supabase
      .from("owner_profile")
      .select("user_id")
      .eq("id", true)
      .maybeSingle();

    return retry?.user_id === userId;
  }

  return existing.user_id === userId;
}

export async function requireOwner(): Promise<AuthenticatedOwner> {
  if (!isAuthConfigured()) {
    redirect("/login?error=config");
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !isAllowedOwnerEmail(user.email)) {
    if (user) {
      await supabase.auth.signOut();
      redirect("/login?error=unauthorized");
    }
    redirect("/login");
  }

  const email = user.email ?? "";
  const isOwnerLocked = await ensureOwnerProfile(supabase, user.id, email);
  if (!isOwnerLocked) {
    await supabase.auth.signOut();
    redirect("/login?error=unauthorized");
  }

  return {
    supabase,
    userId: user.id,
    email,
  };
}

export async function requireOwnerForAction(): Promise<AuthenticatedOwner> {
  if (!isAuthConfigured()) {
    throw new Error("Ứng dụng chưa được cấu hình biến môi trường Supabase / OWNER_EMAIL.");
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !isAllowedOwnerEmail(user.email)) {
    if (user) {
      await supabase.auth.signOut();
    }
    throw new Error("Phiên đăng nhập không hợp lệ hoặc không có quyền truy cập.");
  }

  const email = user.email ?? "";
  const isOwnerLocked = await ensureOwnerProfile(supabase, user.id, email);
  if (!isOwnerLocked) {
    await supabase.auth.signOut();
    throw new Error("Tài khoản không khớp chủ sở hữu duy nhất của hệ thống.");
  }

  return {
    supabase,
    userId: user.id,
    email,
  };
}
