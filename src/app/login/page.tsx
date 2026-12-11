import { Suspense } from "react";
import { BookOpenCheck, ShieldAlert } from "lucide-react";
import { LoginForm } from "@/components/login-form";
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
    "Liên kết đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng yêu cầu liên kết mới.",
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
            Gia sư 1-1 · ESL &amp; AEAS
          </span>
        </div>
        <CardTitle className="text-xl">Đăng nhập giáo viên</CardTitle>
        <CardDescription>
          Hệ thống nội bộ dành cho một gia sư duy nhất. Đăng nhập bằng Magic Link
          qua email, đã khóa đăng ký công khai.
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
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-8">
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
