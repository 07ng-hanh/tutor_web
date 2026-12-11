"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getOwnerEmail, isAuthConfigured } from "@/lib/env";
import { ensureOwnerProfile, isAllowedOwnerEmail } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

export interface LoginActionState {
  status: "idle" | "error";
  message?: string;
}

const loginPasswordSchema = z.object({
  password: z.string().min(1, "Vui lòng nhập mật khẩu."),
});

export async function signInWithPasswordAction(
  _prevState: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  const ownerEmail = getOwnerEmail();
  if (!isAuthConfigured() || !ownerEmail) {
    return {
      status: "error",
      message:
        "Chưa cấu hình đủ biến môi trường Supabase và OWNER_EMAIL trên máy chủ.",
    };
  }

  const rawPassword = formData.get("password");
  const parsed = loginPasswordSchema.safeParse({
    password: typeof rawPassword === "string" ? rawPassword : "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Vui lòng nhập mật khẩu.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: ownerEmail,
    password: parsed.data.password,
  });

  if (error) {
    if (error.message.toLowerCase().includes("invalid login credentials")) {
      return {
        status: "error",
        message:
          "Mật khẩu không đúng. Nếu quên mật khẩu, hãy đặt lại trực tiếp trong Supabase Dashboard → Authentication → Users.",
      };
    }
    return {
      status: "error",
      message: `Không thể đăng nhập: ${error.message}`,
    };
  }

  if (
    !data.user ||
    !isAllowedOwnerEmail(data.user.email) ||
    !(await ensureOwnerProfile(
      supabase,
      data.user.id,
      data.user.email ?? ownerEmail
    ))
  ) {
    await supabase.auth.signOut();
    return {
      status: "error",
      message:
        "Tài khoản không khớp chủ sở hữu duy nhất được cấu hình trong hệ thống.",
    };
  }

  redirect("/");
}

export async function signOutAction(): Promise<void> {
  if (isAuthConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
