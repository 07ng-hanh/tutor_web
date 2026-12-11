"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isAuthConfigured } from "@/lib/env";
import { isAllowedOwnerEmail } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

export interface MagicLinkState {
  status: "idle" | "sent" | "error";
  message?: string;
}

const loginEmailSchema = z.object({
  email: z.string().trim().email("Vui lòng nhập địa chỉ email hợp lệ."),
});

async function resolveOriginFromHeaders(): Promise<string> {
  const hdrs = await headers();
  const originHeader = hdrs.get("origin");
  if (originHeader) return originHeader;

  const forwardedHost = hdrs.get("x-forwarded-host") ?? hdrs.get("host");
  const proto = hdrs.get("x-forwarded-proto") ?? "https";
  if (forwardedHost) {
    return `${proto}://${forwardedHost}`;
  }
  return "http://localhost:3000";
}

export async function sendMagicLinkAction(
  _prevState: MagicLinkState,
  formData: FormData
): Promise<MagicLinkState> {
  if (!isAuthConfigured()) {
    return {
      status: "error",
      message:
        "Chưa cấu hình đủ biến môi trường Supabase và OWNER_EMAIL trên máy chủ.",
    };
  }

  const parsed = loginEmailSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Email không hợp lệ.",
    };
  }

  const email = parsed.data.email.toLowerCase();

  if (!isAllowedOwnerEmail(email)) {
    return {
      status: "error",
      message:
        "Hệ thống chỉ cấp quyền cho một tài khoản gia sư duy nhất. Email này không khớp OWNER_EMAIL.",
    };
  }

  const origin = await resolveOriginFromHeaders();
  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${origin}/auth/callback`,
    },
  });

  if (error) {
    if (error.message.toLowerCase().includes("signups not allowed")) {
      return {
        status: "error",
        message:
          "Email khớp OWNER_EMAIL nhưng chưa được tạo trong Supabase Auth → Users. Hãy tạo user này một lần trong Supabase Dashboard rồi thử lại.",
      };
    }
    return {
      status: "error",
      message: `Không gửi được liên kết đăng nhập: ${error.message}`,
    };
  }

  return {
    status: "sent",
    message:
      "Đã gửi Magic Link tới hộp thư của bạn. Hãy mở liên kết trên thiết bị này để đăng nhập.",
  };
}

export async function signOutAction(): Promise<void> {
  if (isAuthConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
