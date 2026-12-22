import { Suspense } from "react";
import { BookOpenCheck, ShieldAlert } from "lucide-react";
import { LoginForm } from "@/components/login-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getEnvConfigStatus } from "@/lib/env";

const ERROR_MESSAGES: Record<string, string> = {
  unauthorized:
    "Tài khoản không khớp email chủ sở hữu duy nhất được cấu hình trong hệ thống.",
  auth_failed:
    "Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại bằng mật khẩu.",
  config:
    "Ứng dụng chưa cấu hình đủ biến môi trường trên máy chủ (Supabase URL, Publishable Key, OWNER_EMAIL).",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const envStatus = getEnvConfigStatus();
  const isConfigured =
    envStatus.hasSupabaseUrl &&
    envStatus.hasPublishableKey &&
    envStatus.hasOwnerEmail;

  const urlError = params.error ? ERROR_MESSAGES[params.error] : undefined;

  return (
    <Card className="w-full max-w-md border-border shadow-sm">
      <CardHeader className="gap-2">
        <div className="flex items-center gap-2 text-primary">
          <BookOpenCheck className="size-5" aria-hidden="true" />
          <span className="text-sm font-semibold tracking-tight">
            Gia sư 1-1 · 4 kỹ năng (Nghe · Nói · Đọc · Viết)
          </span>
        </div>
        <CardTitle className="text-xl">Đăng nhập giáo viên</CardTitle>
        <CardDescription>
          Hệ thống nội bộ dành cho một gia sư duy nhất. Nhập mật khẩu để truy
          cập (đã tắt đăng nhập qua email).
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {!isConfigured ? (
          <Alert variant="destructive">
            <ShieldAlert aria-hidden="true" />
            <AlertTitle>Thiếu cấu hình môi trường</AlertTitle>
            <AlertDescription>
              Cần khai báo đủ 3 biến:{" "}
              <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
              <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>,{" "}
              <code>OWNER_EMAIL</code> trong Vercel Environment Variables hoặc{" "}
              <code>.env.local</code>.
            </AlertDescription>
          </Alert>
        ) : null}

        {urlError && isConfigured ? (
          <Alert variant="destructive">
            <ShieldAlert aria-hidden="true" />
            <AlertTitle>Thông báo xác thực</AlertTitle>
            <AlertDescription>{urlError}</AlertDescription>
          </Alert>
        ) : null}

        <LoginForm disabled={!isConfigured} />

        <p className="text-xs leading-relaxed text-muted-foreground">
          Quên mật khẩu? Đổi trực tiếp trong Supabase Dashboard → Authentication
          → Users (không gửi email).
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-8">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <Suspense
        fallback={
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Đang tải…</CardTitle>
            </CardHeader>
          </Card>
        }
      >
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
